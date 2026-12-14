import type { RecipeDraft } from '@/shared/types';
import i18n from '@/i18n';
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

/** "Please check" notes for fields the reader was unsure about (in the app's language). */
export function confidenceHints(
  draft: RecipeDraft
): Partial<Record<'title' | 'ingredients' | 'instructions' | 'prepTime', string>> {
  const hints: Partial<Record<'title' | 'ingredients' | 'instructions' | 'prepTime', string>> = {};
  for (const field of ['title', 'ingredients', 'instructions', 'prepTime'] as const) {
    const level = draft.confidence?.[field];
    const name = i18n.t(`hints.fields.${field}`);
    if (level === 'low') hints[field] = i18n.t('hints.low', { field: name });
    else if (level === 'medium') hints[field] = i18n.t('hints.medium', { field: name });
  }
  if (!draft.title.trim() && !hints.title) hints.title = i18n.t('hints.noTitle');
  if (draft.ingredients.length === 0 && !hints.ingredients) {
    hints.ingredients = i18n.t('hints.noIngredients');
  }
  if (!draft.instructions.trim() && !hints.instructions) {
    hints.instructions = i18n.t('hints.noSteps');
  }
  return hints;
}
