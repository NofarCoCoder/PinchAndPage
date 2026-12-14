// Many photos at once: each photo becomes one recipe, read on the server.
//
// 1. The import-batch function makes a batch and gives a storage path per photo.
// 2. Each photo is shrunk and uploaded. On iPhone/Android the uploads go through
//    the system's background transfer service, so they keep going after the app
//    is closed. On the web they are uploaded while the page is open.
// 3. The server reads the photos one by one (import-worker, run every minute)
//    and saves each recipe straight into the cookbook, marked "needs review".
// The app only follows along: my_import_progress() reports how far each batch is.
import { Platform } from 'react-native';
import i18n from '@/i18n';
import { supabase, supabaseAnonKey, supabaseUrl } from '@/lib/supabase';
import { hasNativeModule } from '@/lib/nativeModules';
import { compressImage, type PickedMedia } from '@/features/media';
import { ImportError, toImportError } from './importService';

export const MAX_BULK_PHOTOS = 100;
const IMAGE_MAX_DIMENSION = 1800;
const WEB_UPLOADS_AT_ONCE = 3;

export interface BatchProgress {
  batchId: string;
  bookId: string;
  total: number;
  done: number;
  notRecipe: number;
  failed: number;
  createdAt: Date;
  finishedAt: Date | null;
}

/** Photos the server has finished with, read or not. */
export function handledCount(progress: Pick<BatchProgress, 'done' | 'notRecipe' | 'failed'>): number {
  return progress.done + progress.notRecipe + progress.failed;
}

type Listener = () => void;

/** Upload progress in this app session (the server can't see a photo until it arrives). */
const uploads = new Map<string, { sent: number; total: number }>();
const listeners = new Set<Listener>();
const emit = () => listeners.forEach((listener) => listener());

export const bulkUploads = {
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
  get(batchId: string) {
    return uploads.get(batchId);
  },
};

function markSent(batchId: string) {
  const entry = uploads.get(batchId);
  if (!entry) return;
  entry.sent += 1;
  emit();
}

async function uploadNative(path: string, uri: string, token: string): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded only on iPhone/Android
  const FileSystem = require('expo-file-system/legacy') as typeof import('expo-file-system/legacy');
  const result = await FileSystem.uploadAsync(`${supabaseUrl}/storage/v1/object/import-temp/${path}`, uri, {
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.BINARY_CONTENT,
    // Keeps uploading when the app is closed or the phone is locked.
    sessionType: FileSystem.FileSystemSessionType.BACKGROUND,
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: supabaseAnonKey,
      'Content-Type': 'image/jpeg',
      'x-upsert': 'true',
    },
  });
  if (result.status >= 300) throw new Error(`upload failed (${result.status})`);
}

async function uploadWeb(path: string, uri: string): Promise<void> {
  const blob = await (await fetch(uri)).blob();
  const { error } = await supabase.storage
    .from('import-temp')
    .upload(path, blob, { contentType: blob.type || 'image/jpeg', upsert: true });
  if (error) throw error;
}

export const bulkImportService = {
  /**
   * Starts reading `photos` into `bookId`. Resolves once every photo has been
   * handed to the uploader (on a phone, the uploads then carry on by themselves).
   */
  async start(
    bookId: string,
    photos: PickedMedia[],
    onPrepared?: (prepared: number, total: number) => void
  ): Promise<string> {
    if (!photos.length) throw new ImportError('no_photos', i18n.t('server.noPhotos'));
    const chosen = photos.slice(0, MAX_BULK_PHOTOS);

    const { data, error } = await supabase.functions.invoke('import-batch', {
      body: { action: 'start', bookId, count: chosen.length },
    });
    if (error) throw await toImportError(error);
    const { batchId, paths } = data as { batchId: string; paths: string[] };

    // A fresh sign-in token, so uploads that iOS starts a little later still go through.
    const { data: refreshed } = await supabase.auth.refreshSession();
    const token = refreshed.session?.access_token ?? (await supabase.auth.getSession()).data.session?.access_token ?? '';

    uploads.set(batchId, { sent: 0, total: chosen.length });
    emit();

    const background = Platform.OS !== 'web' && hasNativeModule('FileSystem');
    if (background) {
      for (const [index, photo] of chosen.entries()) {
        const uri = await compressImage(photo.uri, IMAGE_MAX_DIMENSION);
        // Not awaited: the system uploads them, even after the app is closed.
        uploadNative(paths[index], uri, token)
          .then(() => markSent(batchId))
          .catch(() => undefined); // The server waits up to a day for a photo, then skips it.
        onPrepared?.(index + 1, chosen.length);
      }
      return batchId;
    }

    // Web: upload a few at a time while the page is open.
    let next = 0;
    let prepared = 0;
    const worker = async () => {
      while (next < chosen.length) {
        const index = next++;
        try {
          const uri = await compressImage(chosen[index].uri, IMAGE_MAX_DIMENSION);
          await uploadWeb(paths[index], uri);
          markSent(batchId);
        } catch {
          // Skipped by the server after a day.
        }
        prepared += 1;
        onPrepared?.(prepared, chosen.length);
      }
    };
    await Promise.all(Array.from({ length: WEB_UPLOADS_AT_ONCE }, worker));
    return batchId;
  },

  async progress(): Promise<BatchProgress[]> {
    const { data, error } = await supabase.rpc('my_import_progress');
    if (error) throw error;
    return ((data ?? []) as Record<string, unknown>[]).map((row) => ({
      batchId: String(row.batch_id),
      bookId: String(row.book_id),
      total: Number(row.total),
      done: Number(row.done),
      notRecipe: Number(row.not_recipe),
      failed: Number(row.failed),
      createdAt: new Date(String(row.created_at)),
      finishedAt: row.finished_at ? new Date(String(row.finished_at)) : null,
    }));
  },

  /** Hides a finished batch's progress button. */
  async dismiss(batchId: string): Promise<void> {
    uploads.delete(batchId);
    emit();
    await supabase.from('import_batches').update({ seen_at: new Date().toISOString() }).eq('id', batchId);
  },

  async cancel(batchId: string): Promise<void> {
    const { error } = await supabase.functions.invoke('import-batch', { body: { action: 'cancel', batchId } });
    if (error) throw await toImportError(error);
  },
};
