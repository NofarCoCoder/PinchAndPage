import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';

export const QUERY_CACHE_MAX_AGE = 7 * 24 * 60 * 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Serve cached pages while offline instead of failing the request.
      networkMode: 'offlineFirst',
      staleTime: 30 * 1000,
      gcTime: QUERY_CACHE_MAX_AGE,
      retry: 2,
      refetchOnWindowFocus: false,
    },
    mutations: {
      networkMode: 'offlineFirst',
    },
  },
});

export const queryPersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'pinchandpage-query-cache',
  throttleTime: 1000,
});

/**
 * Runs once the saved lists are back after the app (or the website) reopens.
 * They show at once, but they count as out of date, so each one is fetched
 * again as soon as a screen uses it. Without this, a change made just before a
 * reload could stay hidden for up to 30 seconds (the freshness window above).
 * Offline, the saved lists simply stay.
 */
export function afterCacheRestored(): Promise<void> {
  return queryClient.invalidateQueries();
}
