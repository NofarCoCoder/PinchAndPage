import { useCallback, useMemo } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Recipe } from '@/shared/types';
import { recipeService, CreateRecipeInput, UpdateRecipeInput } from '../services/recipeService';
import { useAuth } from '@/features/auth';

export const recipesQueryKey = (bookId?: string | null) => ['recipes', bookId ?? 'none'] as const;
export const recipeQueryKey = (recipeId?: string | null) => ['recipe', recipeId ?? 'none'] as const;
export const favoritesQueryKey = (userId?: string | null) => ['favorites', userId ?? 'signed-out'] as const;
export const recipeCountQueryKey = (userId?: string | null) => ['recipe-count', userId ?? 'signed-out'] as const;

export function useRecipes(bookId?: string) {
  const { session } = useAuth();
  const queryClient = useQueryClient();
  const queryKey = useMemo(() => recipesQueryKey(bookId), [bookId]);

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await recipeService.listRecipes(bookId!);
      if (error) throw error;
      return data;
    },
    enabled: !!bookId && !!session,
  });

  const fetchRecipes = useCallback(async () => {
    await query.refetch();
  }, [query]);

  const createRecipe = useCallback(
    async (input: CreateRecipeInput) => {
      const result = await recipeService.createRecipe(input);
      if (!result.error && result.data) {
        const created = result.data;
        queryClient.setQueryData<Recipe[]>(queryKey, (previous) => [created, ...(previous ?? [])]);
        queryClient.setQueryData(recipeQueryKey(created.id), created);
        queryClient.invalidateQueries({ queryKey: ['recipe-count'] });
        queryClient.invalidateQueries({ queryKey: ['recipe-search'] });
      }
      return result;
    },
    [queryClient, queryKey]
  );

  const updateRecipe = useCallback(
    async (id: string, updates: UpdateRecipeInput) => {
      const result = await recipeService.updateRecipe(id, updates);
      if (!result.error && result.data) {
        const updated = result.data;
        queryClient.setQueryData<Recipe[]>(queryKey, (previous) =>
          previous?.map((recipe) => (recipe.id === id ? updated : recipe))
        );
        queryClient.setQueryData(recipeQueryKey(id), updated);
      }
      return result;
    },
    [queryClient, queryKey]
  );

  const deleteRecipe = useCallback(
    async (id: string) => {
      const result = await recipeService.deleteRecipe(id);
      if (!result.error) {
        queryClient.setQueryData<Recipe[]>(queryKey, (previous) =>
          previous?.filter((recipe) => recipe.id !== id)
        );
        queryClient.removeQueries({ queryKey: recipeQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: ['recipe-count'] });
        queryClient.invalidateQueries({ queryKey: ['recipe-search'] });
      }
      return result;
    },
    [queryClient, queryKey]
  );

  const toggleFavorite = useCallback(
    async (id: string, currentStatus: boolean) => {
      const nextStatus = !currentStatus;
      const apply = (status: boolean) => {
        queryClient.setQueryData<Recipe[]>(queryKey, (previous) =>
          previous?.map((recipe) =>
            recipe.id === id ? { ...recipe, isFavorite: status } : recipe
          )
        );
        queryClient.setQueryData<Recipe | null>(recipeQueryKey(id), (previous) =>
          previous ? { ...previous, isFavorite: status } : previous
        );
      };

      apply(nextStatus);
      const result = await recipeService.toggleFavorite(id, nextStatus);
      if (result.error) {
        apply(currentStatus);
      } else {
        queryClient.invalidateQueries({ queryKey: ['favorites'] });
      }
      return result;
    },
    [queryClient, queryKey]
  );

  /** Colors a recipe's square straight away, and undoes it if saving fails. */
  const setTileColor = useCallback(
    async (id: string, color: string | null) => {
      const previous = queryClient.getQueryData<Recipe[]>(queryKey)?.find((recipe) => recipe.id === id)?.tileColor;
      const apply = (value: string | undefined) => {
        queryClient.setQueryData<Recipe[]>(queryKey, (list) =>
          list?.map((recipe) => (recipe.id === id ? { ...recipe, tileColor: value } : recipe))
        );
        queryClient.setQueryData<Recipe | null>(recipeQueryKey(id), (recipe) =>
          recipe ? { ...recipe, tileColor: value } : recipe
        );
      };
      apply(color ?? undefined);
      const result = await recipeService.updateRecipe(id, { tileColor: color });
      if (result.error) apply(previous);
      return result;
    },
    [queryClient, queryKey]
  );

  return {
    recipes: query.data ?? [],
    setTileColor,
    isLoading: query.isLoading && !!bookId,
    error: (query.error as Error | null) ?? null,
    fetchRecipes,
    createRecipe,
    updateRecipe,
    deleteRecipe,
    toggleFavorite,
  };
}

/**
 * Reads a single recipe. The key is shared with the cooking screen so a
 * recipe opened once stays readable from the persisted cache while offline.
 */
export function useRecipe(recipeId?: string) {
  const { session } = useAuth();

  const query = useQuery({
    queryKey: recipeQueryKey(recipeId),
    queryFn: async () => {
      const { data, error } = await recipeService.getRecipe(recipeId!);
      if (error) throw error;
      return data;
    },
    enabled: !!recipeId && !!session,
  });

  return {
    recipe: query.data ?? null,
    isLoading: query.isLoading && !!recipeId,
    error: (query.error as Error | null) ?? null,
    refetch: query.refetch,
  };
}

export function useFavoriteRecipes() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const queryKey = useMemo(() => favoritesQueryKey(userId), [userId]);

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      const { data, error } = await recipeService.listFavorites();
      if (error) throw error;
      return data;
    },
    enabled: !!userId,
  });

  return {
    recipes: query.data ?? [],
    isLoading: query.isLoading,
    error: (query.error as Error | null) ?? null,
    refetch: query.refetch,
  };
}
