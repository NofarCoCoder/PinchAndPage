import type { RecipeDraft } from '@/shared/types';
import type { PickedMedia } from '@/features/media';
import type { ImportMethod } from './importService';

/**
 * Hands an import result from the link/photo screens to the review screen.
 * Drafts can be long, so they travel in memory instead of in route params.
 * Nothing is saved until the person confirms on the review screen.
 */
export interface PendingImport {
  draft: RecipeDraft;
  method: ImportMethod;
  bookId?: string;
}

let pendingImport: PendingImport | null = null;
let sharedPhotos: PickedMedia[] = [];

export const importDraftStore = {
  set(value: PendingImport) {
    pendingImport = value;
  },
  get(): PendingImport | null {
    return pendingImport;
  },
  clear() {
    pendingImport = null;
  },
  /** Photos shared into the app from another app, waiting for the photo import screen. */
  setSharedPhotos(photos: PickedMedia[]) {
    sharedPhotos = photos;
  },
  peekSharedPhotos(): PickedMedia[] {
    return sharedPhotos;
  },
  clearSharedPhotos() {
    sharedPhotos = [];
  },
};

/** "Please check" notes for fields the reader was unsure about. */
export function confidenceHints(
  draft: RecipeDraft
): Partial<Record<'title' | 'ingredients' | 'instructions' | 'prepTime', string>> {
  const hints: Partial<Record<'title' | 'ingredients' | 'instructions' | 'prepTime', string>> = {};
  const labels = {
    title: 'title',
    ingredients: 'ingredients',
    instructions: 'steps',
    prepTime: 'time',
  } as const;
  for (const field of Object.keys(labels) as (keyof typeof labels)[]) {
    const level = draft.confidence?.[field];
    if (level === 'low') hints[field] = `Please check the ${labels[field]}: this part was hard to read.`;
    else if (level === 'medium') hints[field] = `Worth a quick look: the ${labels[field]} may not be exact.`;
  }
  if (!draft.title.trim() && !hints.title) hints.title = 'Add a title for this recipe.';
  if (draft.ingredients.length === 0 && !hints.ingredients) {
    hints.ingredients = 'No ingredients were found. Add them here.';
  }
  if (!draft.instructions.trim() && !hints.instructions) {
    hints.instructions = 'No steps were found. Add them here.';
  }
  return hints;
}
