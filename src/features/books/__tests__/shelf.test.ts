import type { Book } from '@/shared/types';
import { arrangeShelf, inMyOrder, moveInOrder } from '../utils/shelf';
import { isLightColor, resolveCover } from '../utils/cover';

const book = (id: string, title: string, day: number, extra: Partial<Book> = {}): Book => ({
  id,
  title,
  ownerId: 'u1',
  isFavorite: false,
  createdAt: new Date(2026, 10, day),
  ...extra,
});

const books = [
  book('a', 'Soups', 1, { position: 1 }),
  book('b', 'Baking', 2, { position: 0, isFavorite: true }),
  book('c', 'Salads', 3, { description: 'Summer bowls' }),
  book('d', 'עוגות', 4, { coverStyle: { text: 'Grandma Rina' } }),
];
const ids = (list: Book[]) => list.map((item) => item.id);

describe('the shelf', () => {
  it('keeps my order first, then unarranged books newest first', () => {
    expect(ids(inMyOrder(books))).toEqual(['b', 'a', 'd', 'c']);
  });

  it('sorts by newest and A–Z', () => {
    expect(ids(arrangeShelf(books, { sort: 'newest' }))).toEqual(['d', 'c', 'b', 'a']);
    expect(ids(arrangeShelf(books, { sort: 'title' })).slice(0, 3)).toEqual(['b', 'c', 'a']);
  });

  it('searches titles, descriptions and the text on the cover', () => {
    expect(ids(arrangeShelf(books, { sort: 'mine', query: 'soup' }))).toEqual(['a']);
    expect(ids(arrangeShelf(books, { sort: 'mine', query: 'SUMMER' }))).toEqual(['c']);
    expect(ids(arrangeShelf(books, { sort: 'mine', query: 'rina' }))).toEqual(['d']);
    expect(ids(arrangeShelf(books, { sort: 'mine', query: 'עוּגוֹת' }))).toEqual(['d']);
  });

  it('shows only favorites when asked', () => {
    expect(ids(arrangeShelf(books, { sort: 'mine', favoritesOnly: true }))).toEqual(['b']);
  });

  it('moves a book up or down in my order', () => {
    expect(moveInOrder(books, 'a', -1)).toEqual(['a', 'b', 'd', 'c']);
    expect(moveInOrder(books, 'c', 1)).toEqual(['b', 'a', 'd', 'c']);
  });
});

describe('cover design', () => {
  it('keeps old photo covers as they were: whole photo, title underneath', () => {
    const cover = resolveCover(book('x', 'Pies', 1, { coverImageUrl: 'https://x/p.jpg' }));
    expect(cover.photo).toBe('full');
    expect(cover.titleOnCover).toBe(false);
  });

  it('puts the title on the cover for framed and top photos, or when asked', () => {
    expect(resolveCover(book('x', 'Pies', 1, { coverImageUrl: 'u', coverStyle: { photo: 'framed' } })).titleOnCover).toBe(true);
    expect(resolveCover(book('x', 'Pies', 1, { coverImageUrl: 'u', coverStyle: { titleOnPhoto: true } })).titleOnCover).toBe(true);
    expect(resolveCover(book('x', 'Pies', 1)).photo).toBeNull();
  });

  it('uses dark lettering on light cloth', () => {
    expect(isLightColor('#EFE5D0')).toBe(true);
    expect(isLightColor('#263B73')).toBe(false);
    expect(resolveCover(book('x', 'Pies', 1, { coverStyle: { color: '#EFE5D0' } })).ink).not.toBe(
      resolveCover(book('x', 'Pies', 1, { coverStyle: { color: '#263B73' } })).ink
    );
  });
});

describe('books restored from the offline cache', () => {
  it('sorts when dates come back as text', () => {
    const cached = [
      { ...book('old', 'Old', 1), createdAt: '2026-11-01T00:00:00Z' as unknown as Date },
      { ...book('new', 'New', 1), createdAt: '2026-11-20T00:00:00Z' as unknown as Date },
    ];
    expect(ids(arrangeShelf(cached, { sort: 'newest' }))).toEqual(['new', 'old']);
    expect(ids(inMyOrder(cached))).toEqual(['new', 'old']);
  });
});
