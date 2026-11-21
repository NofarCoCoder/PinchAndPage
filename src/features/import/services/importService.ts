import { FunctionsFetchError, FunctionsHttpError, FunctionsRelayError } from '@supabase/supabase-js';
import { parseStorageUrl, supabase, uploadMedia } from '@/lib/supabase';
import { RecipeDraftSchema, type RecipeDraft } from '@/shared/types';
import { compressImage, type PickedMedia } from '@/features/media';

/** Pages of one recipe that can be read in a single import. Matches the import-photo function. */
export const MAX_IMPORT_PAGES = 5;
/** Recipe text is small; a larger edge keeps handwriting readable. */
const IMPORT_IMAGE_MAX_DIMENSION = 2000;

export type ImportMethod = 'structured' | 'caption' | 'ai' | 'manual';

export interface ImportResult {
  draft: RecipeDraft;
  method: ImportMethod;
}

/** An import failure with a stable code from the server and a message for people. */
export class ImportError extends Error {
  constructor(
    public code: string,
    message: string
  ) {
    super(message);
    this.name = 'ImportError';
  }
}

const FALLBACK_MESSAGES: Record<string, string> = {
  offline: 'You seem to be offline. Connect to the internet and try again.',
  internal: 'Something went wrong while importing. Please try again.',
};

/** Turns whatever `functions.invoke` returned as an error into an ImportError. */
export async function toImportError(error: unknown): Promise<ImportError> {
  if (error instanceof ImportError) return error;
  if (error instanceof FunctionsHttpError) {
    const response = error.context as Response | undefined;
    try {
      const body = await response?.json();
      if (body?.error?.message) return new ImportError(body.error.code ?? 'internal', body.error.message);
    } catch {
      // Not JSON (for example a gateway error page); fall through.
    }
    if (response?.status === 401) {
      return new ImportError('unauthorized', 'Your session has expired. Please sign in again.');
    }
    return new ImportError('internal', FALLBACK_MESSAGES.internal);
  }
  if (error instanceof FunctionsFetchError || error instanceof FunctionsRelayError) {
    return new ImportError('offline', FALLBACK_MESSAGES.offline);
  }
  return new ImportError('internal', error instanceof Error ? error.message : FALLBACK_MESSAGES.internal);
}

function parseResult(data: unknown, fallbackMethod: ImportMethod): ImportResult {
  const payload = (data ?? {}) as { draft?: unknown; method?: ImportMethod };
  const parsed = RecipeDraftSchema.safeParse(payload.draft);
  if (!parsed.success) {
    throw new ImportError('internal', 'The recipe came back in an unexpected shape. Please try again.');
  }
  return { draft: parsed.data, method: payload.method ?? fallbackMethod };
}

export const importService = {
  /** Reads a recipe from a web page or a TikTok link. */
  async fromLink(url: string): Promise<ImportResult> {
    const trimmed = url.trim();
    if (!/^https?:\/\/\S+$/i.test(trimmed)) {
      throw new ImportError('invalid_url', 'Paste a full web link that starts with http:// or https://.');
    }
    const { data, error } = await supabase.functions.invoke('import-link', { body: { url: trimmed } });
    if (error) throw await toImportError(error);
    return parseResult(data, 'structured');
  },

  /**
   * Uploads photos of one recipe (in page order) to the private import-temp bucket,
   * then asks the import-photo function to read them. The function deletes the uploads.
   */
  async fromPhotos(
    photos: PickedMedia[],
    onProgress?: (stage: 'uploading' | 'reading', progress: number) => void
  ): Promise<ImportResult> {
    if (photos.length === 0) throw new ImportError('no_photos', 'Add at least one photo of the recipe.');
    if (photos.length > MAX_IMPORT_PAGES) {
      throw new ImportError('too_many_photos', `Use at most ${MAX_IMPORT_PAGES} photos for one recipe.`);
    }

    const paths: string[] = [];
    for (const [index, photo] of photos.entries()) {
      const compressed = await compressImage(photo.uri, IMPORT_IMAGE_MAX_DIMENSION);
      const url = await uploadMedia(compressed, 'image', 'import-temp', {
        mimeType: compressed === photo.uri ? photo.mimeType : 'image/jpeg',
        onProgress: (fraction) => onProgress?.('uploading', (index + fraction) / photos.length),
      });
      const location = parseStorageUrl(url);
      if (!location) throw new ImportError('internal', FALLBACK_MESSAGES.internal);
      paths.push(location.path);
    }

    onProgress?.('reading', 0);
    const { data, error } = await supabase.functions.invoke('import-photo', { body: { paths } });
    if (error) throw await toImportError(error);
    return parseResult(data, 'ai');
  },
};
