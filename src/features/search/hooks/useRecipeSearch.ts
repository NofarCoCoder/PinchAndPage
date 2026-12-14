import { useEffect, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/features/auth';
import { mapDbRecipe } from '@/features/recipes';
import type { Recipe } from '@/shared/types';
import { searchRecipesLocally } from '../utils/localSearch';

export const MIN_SEARCH_LENGTH = 2;
const DEBOUNCE_MS = 300;

export const recipeSearchQueryKey = (
  userId: string | null | undefined,
  query: string,
  tags: readonly string[] = []
) => ['recipe-search', userId ?? 'signed-out', query, [...tags].sort().join('|')] as const;

function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** Every recipe React Query has kept on the device (cookbooks opened before, favorites, single recipes). */
function cachedRecipes(queryClient: ReturnType<typeof useQueryClient>): Recipe[] {
  const lists = [
    ...queryClient.getQueriesData<Recipe[]>({ queryKey: ['recipes'] }),
    ...queryClient.getQueriesData<Recipe[]>({ queryKey: ['favorites'] }),
  ].flatMap(([, data]) => (Array.isArray(data) ? data : []));
  const singles = queryClient
    .getQueriesData<Recipe | null>({ queryKey: ['recipe'] })
    .map(([, data]) => data)
    .filter((data): data is Recipe => Boolean(data && !Array.isArray(data)));
  return [...lists, ...singles];
}

/**
 * Searches the signed-in person's recipes by title and ingredients.
 * Uses the search_recipes database function; when that can't be reached
 * (offline), falls back to the recipes saved on this device.
 */
export function useRecipeSearch(rawQuery: string, tags: readonly string[] = []) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const query = useDebounced(rawQuery.trim(), DEBOUNCE_MS);
  const hasText = query.length >= MIN_SEARCH_LENGTH;
  const enabled = Boolean(session) && (hasText || tags.length > 0);
  const textForSearch = hasText ? query : '';

  const result = useQuery({
    queryKey: recipeSearchQueryKey(session?.user.id, textForSearch, tags),
    enabled,
    staleTime: 30_000,
    // Run even when offline: the query function then searches on-device recipes.
    networkMode: 'always',
    queryFn: async (): Promise<{ recipes: Recipe[]; fromDevice: boolean }> => {
      const { data, error } = await supabase.rpc('search_recipes', {
        q: textForSearch,
        tag_filter: [...tags],
      });
      if (error) {
        return {
          recipes: searchRecipesLocally(cachedRecipes(queryClient), textForSearch, tags),
          fromDevice: true,
        };
      }
      return { recipes: (data ?? []).map(mapDbRecipe), fromDevice: false };
    },
  });

  return {
    query,
    recipes: enabled ? (result.data?.recipes ?? []) : [],
    fromDevice: result.data?.fromDevice ?? false,
    hasText,
    isSearching: enabled && (result.isFetching || rawQuery.trim() !== query),
    isTooShort: rawQuery.trim().length > 0 && rawQuery.trim().length < MIN_SEARCH_LENGTH,
  };
}
