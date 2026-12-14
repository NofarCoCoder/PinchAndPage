import type { Book } from '@/shared/types';
import { normalizeForSearch } from '@/features/search/utils/localSearch';

export type ShelfSort = 'mine' | 'newest' | 'title';
export type ShelfView = 'grid' | 'list';

export interface ShelfOptions {
  sort: ShelfSort;
  query?: string;
  favoritesOnly?: boolean;
  /** For A–Z: 'he' sorts Hebrew titles by the Hebrew alphabet. */
  language?: string;
}

/** Creation time; books restored from the offline cache carry their date as text. */
function createdTime(book: Book): number {
  const time = new Date(book.createdAt as Date | string).getTime();
  return Number.isNaN(time) ? 0 : time;
}

/**
 * "My order": books the person arranged come first in their order; the rest
 * (new ones) follow, newest first.
 */
export function inMyOrder(books: Book[]): Book[] {
  return [...books].sort((a, b) => {
    const pa = a.position ?? Number.POSITIVE_INFINITY;
    const pb = b.position ?? Number.POSITIVE_INFINITY;
    if (pa !== pb) return pa - pb;
    return createdTime(b) - createdTime(a);
  });
}

function matches(book: Book, needle: string): boolean {
  return [book.title, book.description, book.coverStyle?.text].some(
    (field) => !!field && normalizeForSearch(field).includes(needle)
  );
}

/** The shelf as shown: searched, filtered to favorites if asked, and sorted. */
export function arrangeShelf(books: Book[], options: ShelfOptions): Book[] {
  const needle = normalizeForSearch(options.query ?? '');
  let shown = books.filter((book) => (!options.favoritesOnly || book.isFavorite) && (!needle || matches(book, needle)));
  if (options.sort === 'mine') shown = inMyOrder(shown);
  else if (options.sort === 'newest') shown = [...shown].sort((a, b) => createdTime(b) - createdTime(a));
  else {
    const collator = new Intl.Collator(options.language === 'he' ? 'he' : 'en', { sensitivity: 'base', numeric: true });
    shown = [...shown].sort((a, b) => collator.compare(a.title, b.title));
  }
  return shown;
}

/** Moves one book a place earlier (-1) or later (+1) in "my order"; returns the new id order. */
export function moveInOrder(books: Book[], id: string, step: -1 | 1): string[] {
  const ids = inMyOrder(books).map((book) => book.id);
  const from = ids.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  [ids[from], ids[to]] = [ids[to], ids[from]];
  return ids;
}
