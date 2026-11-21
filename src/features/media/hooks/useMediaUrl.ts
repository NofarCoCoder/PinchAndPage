import { useQuery } from '@tanstack/react-query';
import { parseStorageUrl, resolveMediaUrl, SIGNED_URL_TTL_SECONDS } from '@/lib/supabase';

export const mediaUrlQueryKey = (url?: string | null) => ['media-url', url ?? 'none'] as const;

// Re-sign a day before the link expires. The signed URL is kept in the persisted
// query cache, so the same URL (and the image cache behind it) works offline.
const SIGNED_URL_STALE_MS = (SIGNED_URL_TTL_SECONDS - 24 * 60 * 60) * 1000;

/**
 * Returns a loadable URL for a stored media URL (a signed URL for files in our
 * private buckets). Non-storage URLs and local file URIs pass straight through.
 */
export function useMediaUrl(url?: string | null): {
  uri: string | null;
  isLoading: boolean;
  error: Error | null;
} {
  const needsSigning = !!url && parseStorageUrl(url) !== null;

  const query = useQuery({
    queryKey: mediaUrlQueryKey(url),
    queryFn: () => resolveMediaUrl(url!),
    enabled: needsSigning,
    staleTime: SIGNED_URL_STALE_MS,
    gcTime: SIGNED_URL_TTL_SECONDS * 1000,
    retry: 1,
  });

  if (!url) return { uri: null, isLoading: false, error: null };
  if (!needsSigning) return { uri: url, isLoading: false, error: null };

  return {
    uri: query.data ?? null,
    isLoading: query.isLoading,
    error: (query.error as Error | null) ?? null,
  };
}
