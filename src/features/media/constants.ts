import i18n from '@/i18n';
export const MEDIA_LIMITS = {
  /** Largest source photo accepted before compression. */
  imageMaxSourceBytes: 12 * 1024 * 1024,
  /** Longest edge after compression. */
  imageMaxDimension: 1600,
  /** JPEG quality used when compressing photos. */
  imageCompressQuality: 0.7,
  /** Storage bucket limit is 50 MB; keep a margin for headers. */
  videoMaxBytes: 40 * 1024 * 1024,
  /** Three minutes is plenty for a recipe clip. */
  videoMaxDurationMs: 3 * 60 * 1000,
} as const;

/**
 * Returns a plain-language reason when a video is over the length or size limit,
 * or null when it is fine. Unknown values (web pickers often omit them) pass.
 */
export function checkVideoLimits({
  durationMs,
  bytes,
}: {
  durationMs?: number | null;
  bytes?: number | null;
}): string | null {
  if (durationMs && durationMs > MEDIA_LIMITS.videoMaxDurationMs) {
    const minutes = Math.round(MEDIA_LIMITS.videoMaxDurationMs / 60000);
    return i18n.t('media.videoTooLong', { minutes });
  }
  if (bytes && bytes > MEDIA_LIMITS.videoMaxBytes) {
    return i18n.t('media.videoTooBig', { size: formatFileSize(bytes), max: formatFileSize(MEDIA_LIMITS.videoMaxBytes) });
  }
  return null;
}

const VIDEO_EXTENSIONS = new Set(['mp4', 'mov', 'm4v', 'webm', '3gp', 'avi']);

export function isVideoUrl(url: string): boolean {
  const clean = url.split('?')[0].toLowerCase();
  const extension = clean.split('.').pop() ?? '';
  return VIDEO_EXTENSIONS.has(extension);
}

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${bytes} B`;
}
