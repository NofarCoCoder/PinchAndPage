import type { QueryClient } from '@tanstack/react-query';
import { pickImageFromLibrary, prepareAndUpload, takePhotoWithCamera } from '@/features/media';
import { recipeQueryKey, recipeService, recipesQueryKey } from '@/features/recipes';
import type { Recipe } from '@/shared/types';

export type PhotoSource = 'camera' | 'library';

/**
 * Takes or picks a photo of the finished dish and saves it first in the
 * recipe's photos. Returns 'cancelled' when nothing was picked.
 */
export async function addDishPhoto(
  recipeId: string,
  bookId: string,
  source: PhotoSource,
  queryClient: QueryClient,
  onPicked?: () => void,
): Promise<'saved' | 'cancelled'> {
  const picked = source === 'camera' ? await takePhotoWithCamera() : await pickImageFromLibrary();
  if (!picked) return 'cancelled';
  onPicked?.();
  const url = await prepareAndUpload(picked, `recipe-media/${bookId}`);
  const current = queryClient.getQueryData<Recipe>(recipeQueryKey(recipeId)) ?? (await recipeService.getRecipe(recipeId)).data;
  const result = await recipeService.updateRecipe(recipeId, { mediaUrls: [url, ...(current?.mediaUrls ?? [])] });
  if (result.error || !result.data) throw result.error ?? new Error('Photo not saved');
  const updated = result.data;
  queryClient.setQueryData(recipeQueryKey(recipeId), updated);
  queryClient.setQueryData<Recipe[]>(recipesQueryKey(bookId), (previous) =>
    previous?.map((item) => (item.id === updated.id ? updated : item)),
  );
  return 'saved';
}
