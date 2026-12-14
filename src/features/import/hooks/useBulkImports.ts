import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/features/auth';
import { bulkImportService, bulkUploads, handledCount, type BatchProgress } from '../services/bulkImport';

export const BULK_IMPORTS_KEY = ['bulk-imports'];

/**
 * The person's bulk imports that are still running or not yet dismissed. Asks
 * the server every 5 seconds while one is running, and again whenever the app
 * comes back to the front. New recipes appear in their cookbook as they are read.
 */
export function useBulkImports() {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: BULK_IMPORTS_KEY,
    queryFn: () => bulkImportService.progress(),
    enabled: Boolean(session),
    refetchInterval: (state) => {
      const data = state.state.data as BatchProgress[] | undefined;
      return data?.some((batch) => !batch.finishedAt) ? 5000 : false;
    },
  });

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') queryClient.invalidateQueries({ queryKey: BULK_IMPORTS_KEY });
    });
    return () => subscription.remove();
  }, [queryClient]);

  // When more recipes are read, refresh that cookbook and the counts.
  const readSoFar = useRef(new Map<string, number>());
  useEffect(() => {
    for (const batch of query.data ?? []) {
      const before = readSoFar.current.get(batch.batchId);
      if (before !== undefined && batch.done > before) {
        queryClient.invalidateQueries({ queryKey: ['recipes', batch.bookId] });
        queryClient.invalidateQueries({ queryKey: ['recipe-count'] });
        queryClient.invalidateQueries({ queryKey: ['recipe-search'] });
      }
      readSoFar.current.set(batch.batchId, batch.done);
    }
  }, [query.data, queryClient]);

  // Re-render as photos finish uploading in this session.
  useSyncExternalStore(bulkUploads.subscribe, () => uploadSnapshot(query.data), () => '');

  /** Hides a batch's button now (also in the offline copy), then tells the server. */
  const dismiss = (batchId: string) => {
    queryClient.setQueryData<BatchProgress[]>(BULK_IMPORTS_KEY, (previous) =>
      previous?.filter((batch) => batch.batchId !== batchId)
    );
    void bulkImportService.dismiss(batchId);
  };

  return { batches: query.data ?? [], refresh: () => query.refetch(), dismiss };
}

function uploadSnapshot(batches: BatchProgress[] | undefined): string {
  return (batches ?? []).map((batch) => `${batch.batchId}:${bulkUploads.get(batch.batchId)?.sent ?? ''}`).join(',');
}

export { handledCount };
