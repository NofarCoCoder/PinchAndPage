import { MEDIA_LIMITS, checkVideoLimits, formatFileSize, isVideoUrl } from '../constants';

describe('media limits', () => {
  it('accepts videos within the limits or with unknown size', () => {
    expect(checkVideoLimits({ durationMs: 60_000, bytes: 5 * 1024 * 1024 })).toBeNull();
    expect(checkVideoLimits({})).toBeNull();
  });

  it('explains why a long video is rejected', () => {
    expect(checkVideoLimits({ durationMs: MEDIA_LIMITS.videoMaxDurationMs + 1 })).toMatch(
      /longer than 3 minutes/
    );
  });

  it('explains why a large video is rejected', () => {
    expect(checkVideoLimits({ bytes: MEDIA_LIMITS.videoMaxBytes + 1 })).toMatch(
      /Choose one under 40\.0 MB/
    );
  });

  it('keeps the video limit below the 50 MB storage bucket limit', () => {
    expect(MEDIA_LIMITS.videoMaxBytes).toBeLessThan(50 * 1024 * 1024);
  });
});

describe('formatFileSize', () => {
  it('formats bytes, kilobytes and megabytes', () => {
    expect(formatFileSize(500)).toBe('500 B');
    expect(formatFileSize(2048)).toBe('2 KB');
    expect(formatFileSize(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});

describe('isVideoUrl', () => {
  it('detects video files, ignoring query strings', () => {
    expect(isVideoUrl('https://x.supabase.co/storage/v1/object/public/recipe-media/u/a.mp4')).toBe(true);
    expect(isVideoUrl('https://x/clip.MOV?token=abc')).toBe(true);
    expect(isVideoUrl('https://x/photo.jpg')).toBe(false);
  });
});
