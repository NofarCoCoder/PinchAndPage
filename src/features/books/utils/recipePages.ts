import type { Recipe } from '@/shared/types';
import { isVideoUrl } from '@/features/media';
import { COVER_SWATCHES, isLightColor } from './cover';

/**
 * Recipes in book order: the first one added is on page 1, like a cookbook
 * written over the years. The contents page and the book reader share it, so
 * page numbers always match.
 */
export function bookOrder(recipes: Recipe[]): Recipe[] {
  const time = (recipe: Recipe) => {
    const value = new Date(recipe.createdAt as Date | string).getTime();
    return Number.isNaN(value) ? 0 : value;
  };
  return [...recipes].sort((a, b) => time(a) - time(b));
}

/** The first photo of the dish (not a video), if any. */
export function dishPhoto(recipe: Pick<Recipe, 'mediaUrls'>): string | undefined {
  return recipe.mediaUrls?.find((url) => !isVideoUrl(url));
}

export interface TileLook {
  /** Show this photo, or the color when undefined. */
  photo?: string;
  color: string;
  /** Lettering color on the color. */
  ink: 'light' | 'dark';
}

/** A chosen color wins; otherwise the dish photo; otherwise a stable color from the title. */
export function tileLook(recipe: Pick<Recipe, 'id' | 'title' | 'mediaUrls' | 'tileColor'>): TileLook {
  let color = recipe.tileColor;
  if (!color) {
    let hash = 0;
    for (const char of recipe.id + recipe.title) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
    color = COVER_SWATCHES[hash % COVER_SWATCHES.length];
  }
  return {
    photo: recipe.tileColor ? undefined : dishPhoto(recipe),
    color,
    ink: isLightColor(color) ? 'dark' : 'light',
  };
}

/** The page number (1 = first recipe) the ribbon is on, or null when there is none or its recipe is gone. */
export function bookmarkedPage(recipes: Recipe[], bookmark?: { recipeId: string } | null): number | null {
  if (!bookmark) return null;
  const index = bookOrder(recipes).findIndex((recipe) => recipe.id === bookmark.recipeId);
  return index === -1 ? null : index + 1;
}
