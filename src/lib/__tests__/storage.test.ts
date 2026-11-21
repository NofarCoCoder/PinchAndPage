import { parseStorageUrl, resolveFileType } from '../supabase';

const BASE = 'https://abc123.supabase.co';

describe('parseStorageUrl', () => {
  it('reads bucket and path from a public URL', () => {
    expect(
      parseStorageUrl(`${BASE}/storage/v1/object/public/covers/user-1/123-abc.jpg`, BASE)
    ).toEqual({ bucket: 'covers', path: 'user-1/123-abc.jpg' });
  });

  it('reads signed and authenticated URLs and ignores the token', () => {
    expect(
      parseStorageUrl(
        `${BASE}/storage/v1/object/sign/recipe-media/user-1/book-9/clip.mp4?token=xyz`,
        BASE
      )
    ).toEqual({ bucket: 'recipe-media', path: 'user-1/book-9/clip.mp4' });
    expect(
      parseStorageUrl(`${BASE}/storage/v1/object/authenticated/covers/u/a.png`, BASE)
    ).toEqual({ bucket: 'covers', path: 'u/a.png' });
  });

  it('decodes escaped path segments', () => {
    expect(
      parseStorageUrl(`${BASE}/storage/v1/object/public/covers/u/my%20photo.jpg`, BASE)
    ).toEqual({ bucket: 'covers', path: 'u/my photo.jpg' });
  });

  it('rejects other hosts, unknown buckets and malformed URLs', () => {
    expect(parseStorageUrl('https://example.com/cat.jpg', BASE)).toBeNull();
    expect(parseStorageUrl(`${BASE}/storage/v1/object/public/avatars/u/a.jpg`, BASE)).toBeNull();
    expect(parseStorageUrl(`${BASE}/storage/v1/object/public/covers`, BASE)).toBeNull();
    expect(parseStorageUrl(`${BASE}/storage/v1/object/list/covers/u/a.jpg`, BASE)).toBeNull();
    expect(parseStorageUrl('file:///var/mobile/photo.jpg', BASE)).toBeNull();
    expect(parseStorageUrl('', BASE)).toBeNull();
  });
});

describe('resolveFileType', () => {
  it('prefers the MIME type reported by the picker', () => {
    expect(resolveFileType('blob:http://localhost:8081/1f2e', 'image', 'image/png')).toEqual({
      extension: 'png',
      contentType: 'image/png',
    });
    expect(resolveFileType('file:///x/clip', 'video', 'video/quicktime')).toEqual({
      extension: 'mov',
      contentType: 'video/quicktime',
    });
  });

  it('never turns a blob: URL into part of the file path (web upload bug)', () => {
    const result = resolveFileType('blob:http://localhost:8082/3d30be86-f58f', 'image');
    expect(result).toEqual({ extension: 'jpg', contentType: 'image/jpeg' });
    expect(result.extension).toMatch(/^[a-z0-9]+$/);
  });

  it('falls back to the file extension of a local path', () => {
    expect(resolveFileType('file:///cache/IMG_0001.HEIC', 'image')).toEqual({
      extension: 'heic',
      contentType: 'image/heic',
    });
    expect(resolveFileType('file:///cache/photo.jpeg?x=1', 'image')).toEqual({
      extension: 'jpg',
      contentType: 'image/jpeg',
    });
  });

  it('uses a safe default when nothing is known', () => {
    expect(resolveFileType('content://media/external/42', 'video')).toEqual({
      extension: 'mp4',
      contentType: 'video/mp4',
    });
  });
});
