/* eslint-disable @typescript-eslint/no-require-imports -- modules are loaded after the mocks */
import { Platform } from 'react-native';

const mockInvoke = jest.fn();
const mockRpc = jest.fn();
const mockUpload = jest.fn(async () => ({ error: null }));
const mockUpdate = jest.fn(() => ({ eq: jest.fn(async () => ({ error: null })) }));
jest.mock('@/lib/supabase', () => ({
  supabaseUrl: 'https://example.supabase.co',
  supabaseAnonKey: 'anon',
  supabase: {
    functions: { invoke: (...args: unknown[]) => mockInvoke(...args) },
    rpc: (...args: unknown[]) => mockRpc(...args),
    auth: {
      refreshSession: jest.fn(async () => ({ data: { session: { access_token: 'token' } } })),
      getSession: jest.fn(async () => ({ data: { session: { access_token: 'token' } } })),
    },
    storage: { from: () => ({ upload: mockUpload }) },
    from: () => ({ update: mockUpdate }),
  },
}));
jest.mock('@/features/media', () => ({ compressImage: jest.fn(async (uri: string) => uri) }));


describe('bulk photo import', () => {
  const { bulkImportService, bulkUploads, handledCount, MAX_BULK_PHOTOS } = require('../services/bulkImport') as typeof import('../services/bulkImport');

  beforeAll(() => {
    Platform.OS = 'web';
    global.fetch = jest.fn(async () => ({ blob: async () => new Blob(['x'], { type: 'image/jpeg' }) })) as unknown as typeof fetch;
  });

  it('starts a batch, uploads each photo to its path and reports preparation', async () => {
    mockInvoke.mockResolvedValueOnce({ data: { batchId: 'b1', paths: ['u/bulk/b1/1.jpg', 'u/bulk/b1/2.jpg', 'u/bulk/b1/3.jpg'] }, error: null });
    const prepared: number[] = [];
    const photos = [1, 2, 3].map((n) => ({ uri: `blob:${n}`, type: 'image' as const }));
    const batchId = await bulkImportService.start('book-1', photos as never, (count) => prepared.push(count));

    expect(batchId).toBe('b1');
    expect(mockInvoke).toHaveBeenCalledWith('import-batch', { body: { action: 'start', bookId: 'book-1', count: 3 } });
    expect(mockUpload.mock.calls.map((call) => (call as unknown[])[0]).sort()).toEqual(['u/bulk/b1/1.jpg', 'u/bulk/b1/2.jpg', 'u/bulk/b1/3.jpg']);
    expect(prepared.sort()).toEqual([1, 2, 3]);
    expect(bulkUploads.get('b1')).toEqual({ sent: 3, total: 3 });
  });

  it('sends at most 100 photos', async () => {
    mockInvoke.mockResolvedValueOnce({ data: { batchId: 'b2', paths: [] }, error: null });
    const photos = Array.from({ length: 120 }, (_, n) => ({ uri: `blob:${n}`, type: 'image' as const }));
    await bulkImportService.start('book-1', photos as never).catch(() => undefined);
    expect(mockInvoke).toHaveBeenLastCalledWith('import-batch', { body: { action: 'start', bookId: 'book-1', count: MAX_BULK_PHOTOS } });
  });

  it('reads progress from the server', async () => {
    mockRpc.mockResolvedValueOnce({
      data: [{ batch_id: 'b1', book_id: 'book-1', total: 3, done: 1, not_recipe: 1, failed: 0, created_at: '2026-11-25T12:00:00Z', finished_at: null }],
      error: null,
    });
    const [batch] = await bulkImportService.progress();
    expect(mockRpc).toHaveBeenCalledWith('my_import_progress');
    expect(batch).toMatchObject({ batchId: 'b1', bookId: 'book-1', total: 3, done: 1, notRecipe: 1, failed: 0, finishedAt: null });
    expect(handledCount(batch)).toBe(2);
  });
});
