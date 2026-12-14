/**
 * Library screen, tapped like a person would: the sort and favorites chips
 * are one choice at a time.
 */
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '@/i18n';
import type { Book } from '@/shared/types';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));
jest.mock('@/lib/supabase', () => ({ supabase: { auth: {}, from: jest.fn(), storage: { from: jest.fn() } } }));
jest.mock('@/features/auth', () => ({ useAuth: () => ({ user: { id: 'u1', email: 'cook@example.com' } }) }));
jest.mock('@/features/settings', () => ({ useDisplayName: () => 'Nofar' }));
jest.mock('@/features/cooking', () => ({ OfflineBanner: () => null }));
jest.mock('@/features/import/components/BulkImportButton', () => ({ BulkImportButtons: () => null }));
jest.mock('@/features/recipes', () => ({
  recipeService: { countRecipes: jest.fn(async () => 3) },
  recipeCountQueryKey: () => ['recipe-count'],
}));

const day = (n: number) => new Date(2026, 0, n);
const mockBooks: Book[] = [
  { id: 'b1', ownerId: 'u1', title: 'Weeknight Dinners', isFavorite: false, position: 0, createdAt: day(1), updatedAt: day(1) } as unknown as Book,
  { id: 'b2', ownerId: 'u1', title: "Grandma's Kitchen", isFavorite: true, position: 1, createdAt: day(2), updatedAt: day(2) } as unknown as Book,
];
jest.mock('@/features/books', () => {
  const actual = jest.requireActual('@/features/books');
  return {
    ...actual,
    useBooks: () => ({ books: mockBooks, isLoading: false, createBook: jest.fn(), toggleFavorite: jest.fn(), saveOrder: jest.fn() }),
    BookCover: () => null,
    BookFormModal: () => null,
  };
});

// eslint-disable-next-line import/first
import LibraryScreen from '@/app/(tabs)/index';

async function renderLibrary() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return await render(
    <QueryClientProvider client={client}>
      <LibraryScreen />
    </QueryClientProvider>
  );
}

const selected = () =>
  ['shelf-sort-mine', 'shelf-sort-newest', 'shelf-sort-title', 'shelf-favorites'].filter(
    (id) => screen.getByTestId(id).props.accessibilityState?.selected
  );

describe('Library sort and favorites', () => {
  it('starts on your own order, with only that chip selected', async () => {
    await renderLibrary();
    await waitFor(() => expect(screen.getByTestId('shelf-sort-mine')).toBeTruthy());
    expect(selected()).toEqual(['shelf-sort-mine']);
  });

  it('favorites replaces the order instead of adding to it', async () => {
    await renderLibrary();
    await fireEvent.press(await screen.findByTestId('shelf-favorites'));
    expect(selected()).toEqual(['shelf-favorites']);
    // Each book on the shelf has its own heart; only the favorite is left.
    expect(screen.queryByTestId('book-favorite-b1')).toBeNull();
    expect(screen.getByTestId('book-favorite-b2')).toBeTruthy();
  });

  it('picking an order clears favorites and shows every book again', async () => {
    await renderLibrary();
    await fireEvent.press(await screen.findByTestId('shelf-favorites'));
    await fireEvent.press(screen.getByTestId('shelf-sort-title'));
    expect(selected()).toEqual(['shelf-sort-title']);
    expect(screen.getByTestId('book-favorite-b1')).toBeTruthy();
    expect(screen.getByTestId('book-favorite-b2')).toBeTruthy();
  });

  it('tapping favorites again goes back to your order', async () => {
    await renderLibrary();
    await fireEvent.press(await screen.findByTestId('shelf-favorites'));
    await fireEvent.press(screen.getByTestId('shelf-favorites'));
    expect(selected()).toEqual(['shelf-sort-mine']);
  });
});
