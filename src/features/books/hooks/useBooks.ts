import { useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Book, type Bookmark } from '@/shared/types';
import { bookService, CreateBookInput, UpdateBookInput } from '../services/bookService';
import { useAuth } from '@/features/auth';

export const booksQueryKey = (userId?: string | null) => ['books', userId ?? 'signed-out'] as const;
export const bookQueryKey = (bookId?: string | null) => ['book', bookId ?? 'none'] as const;

export function useBooks() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => booksQueryKey(userId), [userId]);

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await bookService.listBooks();
      if (error) throw error;
      return data;
    },
    enabled: !!userId,
  });

  const fetchBooks = useCallback(async () => {
    await query.refetch();
  }, [query]);

  const createBook = useCallback(
    async (input: CreateBookInput) => {
      const result = await bookService.createBook(input);
      if (!result.error && result.data) {
        const created = result.data;
        queryClient.setQueryData<Book[]>(queryKey, (previous) => [created, ...(previous ?? [])]);
      }
      return result;
    },
    [queryClient, queryKey]
  );

  const updateBook = useCallback(
    async (id: string, updates: UpdateBookInput) => {
      const result = await bookService.updateBook(id, updates);
      if (!result.error && result.data) {
        const updated = result.data;
        queryClient.setQueryData<Book[]>(queryKey, (previous) =>
          previous?.map((book) => (book.id === id ? updated : book))
        );
        queryClient.setQueryData(bookQueryKey(id), updated);
      }
      return result;
    },
    [queryClient, queryKey]
  );

  const deleteBook = useCallback(
    async (id: string) => {
      const result = await bookService.deleteBook(id);
      if (!result.error) {
        queryClient.setQueryData<Book[]>(queryKey, (previous) =>
          previous?.filter((book) => book.id !== id)
        );
        queryClient.removeQueries({ queryKey: bookQueryKey(id) });
        queryClient.removeQueries({ queryKey: ['recipes', id] });
        queryClient.invalidateQueries({ queryKey: ['recipe-count'] });
        queryClient.invalidateQueries({ queryKey: ['favorites'] });
      }
      return result;
    },
    [queryClient, queryKey]
  );

  /** Hearts a cookbook straight away, and undoes it if saving fails. */
  const toggleFavorite = useCallback(
    async (id: string) => {
      const books = queryClient.getQueryData<Book[]>(queryKey) ?? [];
      const next = !books.find((book) => book.id === id)?.isFavorite;
      const apply = (value: boolean) => {
        queryClient.setQueryData<Book[]>(queryKey, (previous) =>
          previous?.map((book) => (book.id === id ? { ...book, isFavorite: value } : book))
        );
        queryClient.setQueryData<Book | null>(bookQueryKey(id), (previous) =>
          previous ? { ...previous, isFavorite: value } : previous
        );
      };
      apply(next);
      const result = await bookService.setFavorite(id, next);
      if (result.error) apply(!next);
      return result;
    },
    [queryClient, queryKey]
  );

  /** Moves the ribbon straight away (null takes it out), and undoes it if saving fails. */
  const setBookmark = useCallback(
    async (id: string, bookmark: Bookmark | null) => {
      const before = queryClient.getQueryData<Book | null>(bookQueryKey(id)) ??
        queryClient.getQueryData<Book[]>(queryKey)?.find((book) => book.id === id);
      const apply = (value: Bookmark | undefined) => {
        queryClient.setQueryData<Book[]>(queryKey, (previous) =>
          previous?.map((book) => (book.id === id ? { ...book, bookmark: value } : book))
        );
        queryClient.setQueryData<Book | null>(bookQueryKey(id), (previous) =>
          previous ? { ...previous, bookmark: value } : previous
        );
      };
      apply(bookmark ?? undefined);
      const result = await bookService.setBookmark(id, bookmark);
      if (result.error) apply(before?.bookmark);
      return result;
    },
    [queryClient, queryKey]
  );

  /** Puts the shelf in this order straight away, and saves it. */
  const saveOrder = useCallback(
    async (orderedIds: string[]) => {
      const previous = queryClient.getQueryData<Book[]>(queryKey);
      const positions = new Map(orderedIds.map((id, index) => [id, index]));
      queryClient.setQueryData<Book[]>(queryKey, (books) =>
        books?.map((book) => (positions.has(book.id) ? { ...book, position: positions.get(book.id) } : book))
      );
      const result = await bookService.saveOrder(orderedIds);
      if (result.error && previous) queryClient.setQueryData(queryKey, previous);
      return result;
    },
    [queryClient, queryKey]
  );

  return {
    books: query.data ?? [],
    toggleFavorite,
    setBookmark,
    saveOrder,
    isLoading: query.isLoading,
    error: (query.error as Error | null) ?? null,
    fetchBooks,
    createBook,
    updateBook,
    deleteBook,
  };
}

export function useBook(bookId?: string) {
  const { session } = useAuth();

  const query = useQuery({
    queryKey: bookQueryKey(bookId),
    queryFn: async () => {
      const { data, error } = await bookService.getBook(bookId!);
      if (error) throw error;
      return data;
    },
    enabled: !!bookId && !!session,
  });

  return {
    book: query.data ?? null,
    isLoading: query.isLoading && !!bookId,
    error: (query.error as Error | null) ?? null,
    refetch: query.refetch,
  };
}
