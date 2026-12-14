import { supabase } from '@/lib/supabase';
import { toImportError } from '@/features/import/services/importService';

export type ShareKind = 'book' | 'recipe';

export interface SharedRecipe {
  title: string;
  prepTime: string | null;
  difficulty?: string | null;
  ingredients?: string[];
  instructions?: string;
  tags?: string[];
  photoUrl: string | null;
}

export type SharedView =
  | {
      kind: 'book';
      sharedBy: string | null;
      book: {
        title: string;
        description: string | null;
        coverUrl: string | null;
        recipeCount: number;
        recipes: SharedRecipe[];
      };
    }
  | { kind: 'recipe'; sharedBy: string | null; recipe: SharedRecipe };

export const shareService = {
  /** The owner's link for one of their cookbooks or recipes (the same link every time). */
  async linkFor(kind: ShareKind, targetId: string): Promise<string> {
    const { data: auth } = await supabase.auth.getUser();
    const ownerId = auth.user?.id;
    if (!ownerId) throw new Error('Please sign in again.');
    const existing = await supabase
      .from('share_links')
      .select('token')
      .eq('kind', kind)
      .eq('target_id', targetId)
      .maybeSingle();
    if (existing.data?.token) return existing.data.token as string;
    const created = await supabase
      .from('share_links')
      .insert({ owner_id: ownerId, kind, target_id: targetId })
      .select('token')
      .single();
    if (created.error || !created.data) throw created.error ?? new Error('The link couldn’t be made.');
    return created.data.token as string;
  },

  /** What a link shares, for the preview. */
  async view(token: string): Promise<SharedView> {
    const { data, error } = await supabase.functions.invoke('share', { body: { action: 'view', token } });
    if (error) throw await toImportError(error);
    return data as SharedView;
  },

  /** Adds a copy to the caller's account: a whole cookbook, or a recipe into `bookId`. */
  async copy(token: string, bookId?: string): Promise<{ bookId: string; recipeId?: string }> {
    const { data, error } = await supabase.functions.invoke('share', { body: { action: 'copy', token, bookId } });
    if (error) throw await toImportError(error);
    return data as { bookId: string; recipeId?: string };
  },
};
