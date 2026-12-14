import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { AppState, Platform } from 'react-native';

// --- Configuration ---
export const supabaseUrl = (process.env.EXPO_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
export const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

/** False when .env is missing the Supabase URL or key. The app shows a setup notice instead of crashing. */
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabaseConfigError = isSupabaseConfigured
  ? null
  : 'Pinch & Page is not connected to Supabase yet. Copy .env.example to .env, fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY, then restart Expo.';

/**
 * Custom Storage Adapter for Expo SecureStore.
 * Falls back to localStorage on web platforms.
 */
const ExpoSecureStoreAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(key);
      }
      return null;
    }
    try {
      return await SecureStore.getItemAsync(key);
    } catch {
      return null;
    }
  },
  setItem: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
      }
      return;
    }
    try {
      await SecureStore.setItemAsync(key, value);
    } catch {
      // SecureStore may fail if keychain is inaccessible
    }
  },
  removeItem: async (key: string): Promise<void> => {
    if (Platform.OS === 'web') {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(key);
      }
      return;
    }
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {
      // Ignore deletion errors
    }
  },
};

// createClient throws on an empty URL, so a placeholder keeps the app bootable
// (it shows `supabaseConfigError`) when .env has not been set up yet.
export const supabase = createClient(
  supabaseUrl || 'https://not-configured.supabase.co',
  supabaseAnonKey || 'not-configured',
  {
    auth: {
      storage: ExpoSecureStoreAdapter,
      // Jest has no app lifecycle; the refresh timer would outlive the test run.
      autoRefreshToken: process.env.NODE_ENV !== 'test',
      persistSession: true,
      // Web needs this to consume the OAuth tokens Supabase appends to the URL.
      // Native parses the deep-link URL manually in authService instead.
      detectSessionInUrl: Platform.OS === 'web',
    },
  }
);

// Supabase's React Native guidance: refresh tokens only while the app is in the
// foreground, so a backgrounded app doesn't keep timers running.
if (Platform.OS !== 'web' && process.env.NODE_ENV !== 'test') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}

/**
 * Helper to get the current session from Supabase.
 */
export const getSession = async () => {
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    console.error('Error fetching session:', error.message);
    return null;
  }
  return data.session;
};

// --- Storage Helpers ---

// import-temp holds recipe photos only until the import-photo function has read them.
export const MEDIA_BUCKETS = ['covers', 'recipe-media', 'import-temp'] as const;
export type MediaBucket = (typeof MEDIA_BUCKETS)[number];

const isMediaBucket = (value: string): value is MediaBucket =>
  (MEDIA_BUCKETS as readonly string[]).includes(value);

const MIME_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heic',
  'video/mp4': 'mp4',
  'video/quicktime': 'mov',
  'video/webm': 'webm',
};

const EXTENSION_MIMES: Record<string, string> = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  heif: 'image/heic',
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  mov: 'video/quicktime',
  webm: 'video/webm',
};

/**
 * Works out a safe file extension and MIME type for an upload.
 * `blob:` and `data:` URIs (web) carry no usable extension, so the MIME type wins;
 * the extension is always a short alphanumeric token, never a path fragment.
 */
export function resolveFileType(
  uri: string,
  kind: 'image' | 'video',
  mimeType?: string | null
): { extension: string; contentType: string } {
  const mime = mimeType?.toLowerCase().split(';')[0].trim();
  if (mime && MIME_EXTENSIONS[mime]) {
    return { extension: MIME_EXTENSIONS[mime], contentType: mime === 'image/jpg' ? 'image/jpeg' : mime };
  }

  const isLocalPath = !/^(blob:|data:)/i.test(uri);
  const lastSegment = uri.split(/[?#]/)[0].split('/').pop() ?? '';
  const match = isLocalPath ? /\.([a-z0-9]{2,5})$/i.exec(lastSegment) : null;
  const extension = match?.[1].toLowerCase();
  if (extension && EXTENSION_MIMES[extension]) {
    return { extension: extension === 'jpeg' ? 'jpg' : extension, contentType: EXTENSION_MIMES[extension] };
  }

  return kind === 'image'
    ? { extension: 'jpg', contentType: 'image/jpeg' }
    : { extension: 'mp4', contentType: 'video/mp4' };
}

export interface UploadMediaOptions {
  /** Called with a value between 0 and 1 while the file uploads. */
  onProgress?: (fraction: number) => void;
  /** MIME type reported by the picker, if known. */
  mimeType?: string | null;
}

/**
 * Uploads image or video to Supabase Storage under the signed-in user's folder.
 * `folder` is `<bucket>[/<subpath>]`, e.g. `covers` or `recipe-media/<recipeId>`.
 * @param uri The local file URI (file://, content://, blob: or data:).
 * @param kind 'image' or 'video'.
 * @param folder Bucket and optional subpath; the user id is prepended automatically.
 * @returns The object's canonical URL. Buckets are private, so display it through
 *          `resolveMediaUrl` / `useMediaUrl`, which swap in a signed URL.
 */
export const uploadMedia = async (
  uri: string,
  kind: 'image' | 'video',
  folder: string,
  options: UploadMediaOptions = {}
): Promise<string> => {
  const [bucketName, ...pathParts] = folder.split('/').filter(Boolean);

  if (!isMediaBucket(bucketName)) {
    throw new Error(
      `Unknown media bucket "${bucketName}". Use one of: ${MEDIA_BUCKETS.join(', ')}`
    );
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session?.user) {
    throw new Error('You must be signed in to upload media');
  }

  // On web the picker hands back blob:/data: URIs; read the real MIME type from the blob.
  let webBlob: Blob | null = null;
  let mimeType = options.mimeType;
  if (Platform.OS === 'web') {
    webBlob = await (await fetch(uri)).blob();
    mimeType = mimeType || webBlob.type;
  }

  const { extension, contentType } = resolveFileType(uri, kind, mimeType);
  const safeParts = pathParts.map((part) => part.replace(/[^a-zA-Z0-9_-]/g, ''));
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}.${extension}`;
  const filePath = [session.user.id, ...safeParts, fileName].join('/');

  let body: Blob | FormData;
  if (webBlob) {
    body = webBlob;
  } else {
    // React Native streams the file from disk when it is appended as { uri, name, type }.
    const form = new FormData();
    form.append('cacheControl', '31536000');
    form.append('', { uri, name: fileName, type: contentType } as unknown as Blob);
    body = form;
  }

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${supabaseUrl}/storage/v1/object/${bucketName}/${encodeStoragePath(filePath)}`);
    xhr.setRequestHeader('Authorization', `Bearer ${session.access_token}`);
    xhr.setRequestHeader('apikey', supabaseAnonKey);
    xhr.setRequestHeader('x-upsert', 'false');
    if (webBlob) {
      xhr.setRequestHeader('Content-Type', contentType);
      xhr.setRequestHeader('cache-control', 'max-age=31536000');
    }

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        options.onProgress?.(Math.min(event.loaded / event.total, 1));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        options.onProgress?.(1);
        resolve();
        return;
      }
      reject(new Error(describeUploadError(xhr.status, xhr.responseText)));
    };
    xhr.onerror = () => reject(new Error('Upload failed. Check your connection and try again.'));
    xhr.send(body);
  });

  return buildMediaUrl(bucketName, filePath);
};

function encodeStoragePath(path: string): string {
  return path.split('/').map(encodeURIComponent).join('/');
}

function describeUploadError(status: number, responseText: string): string {
  let message = '';
  try {
    message = JSON.parse(responseText)?.message ?? '';
  } catch {
    message = responseText;
  }
  if (status === 413 || /maximum allowed size|too large/i.test(message)) {
    return 'That file is too large to upload.';
  }
  if (status === 415 || /mime type/i.test(message)) {
    return 'That file type is not supported.';
  }
  return message ? `Upload failed: ${message}` : `Upload failed (error ${status}).`;
}

/** Canonical URL stored in the database for an uploaded object. */
export function buildMediaUrl(bucket: MediaBucket, path: string): string {
  return `${supabaseUrl}/storage/v1/object/public/${bucket}/${encodeStoragePath(path)}`;
}

/**
 * Recognises a URL that points at one of our storage buckets
 * (public, signed or authenticated form) and returns its bucket and object path.
 */
export function parseStorageUrl(
  url: string,
  baseUrl: string = supabaseUrl
): { bucket: MediaBucket; path: string } | null {
  if (!url || !baseUrl) return null;
  const prefix = `${baseUrl.replace(/\/+$/, '')}/storage/v1/object/`;
  if (!url.startsWith(prefix)) return null;

  const rest = url.slice(prefix.length).split(/[?#]/)[0];
  const [access, bucket, ...pathParts] = rest.split('/');
  if (!['public', 'sign', 'authenticated'].includes(access ?? '')) return null;
  if (!bucket || !isMediaBucket(bucket) || pathParts.length === 0) return null;

  try {
    return { bucket, path: pathParts.map(decodeURIComponent).join('/') };
  } catch {
    return null;
  }
}

/** Signed URLs last a week; the app re-signs them well before they expire. */
export const SIGNED_URL_TTL_SECONDS = 7 * 24 * 60 * 60;

/**
 * Turns a stored media URL into one the device can load. Storage URLs from our
 * private buckets become signed URLs; any other URL is returned unchanged.
 */
export async function resolveMediaUrl(url: string): Promise<string> {
  const parsed = parseStorageUrl(url);
  if (!parsed) return url;

  const { data, error } = await supabase.storage
    .from(parsed.bucket)
    .createSignedUrl(parsed.path, SIGNED_URL_TTL_SECONDS);

  if (error || !data?.signedUrl) {
    throw error ?? new Error('Could not load this file.');
  }
  return data.signedUrl;
}
