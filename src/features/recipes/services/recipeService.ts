import { supabase } from '@/lib/supabase';
import { Recipe } from '@/shared/types';

export interface CreateRecipeInput {
  bookId: string;
  title: string;
  ingredients: string[];
  instructions: string;
  prepTime?: string;
  difficulty?: 'Easy' | 'Medium' | 'Hard';
  mediaUrls?: string[];
  sourceType?: 'manual' | 'link' | 'photo';
  sourceUrl?: string;
  isFavorite?: boolean;
}

export interface UpdateRecipeInput {
  title?: string;
  ingredients?: string[];
  instructions?: string;
  prepTime?: string;
  difficulty?: 'Easy' | 'Medium' | 'Hard' | null;
  mediaUrls?: string[];
  sourceType?: 'manual' | 'link' | 'photo';
  sourceUrl?: string;
  isFavorite?: boolean;
}

export function mapDbRecipe(row: Record<string, any>): Recipe {
  return {
    id: row.id,
    bookId: row.book_id,
    title: row.title,
    ingredients: Array.isArray(row.ingredients) ? row.ingredients : [],
    instructions: row.instructions || '',
    prepTime: row.prep_time || undefined,
    difficulty: row.difficulty || undefined,
    mediaUrls: Array.isArray(row.media_urls) ? row.media_urls : undefined,
    sourceType: row.source_type || 'manual',
    sourceUrl: row.source_url || undefined,
    isFavorite: !!row.is_favorite,
    createdAt: row.created_at ? new Date(row.created_at) : new Date(),
    updatedAt: row.updated_at ? new Date(row.updated_at) : new Date(),
  };
}

export const recipeService = {
  /**
   * Retrieves all recipes in a cookbook.
   */
  async listRecipes(bookId: string): Promise<{ data: Recipe[]; error: Error | null }> {
    try {
      const { data, error } = await supabase
        .from('recipes')
        .select('*')
        .eq('book_id', bookId)
        .order('created_at', { ascending: false });

      if (error) {
        return { data: [], error };
      }

      return { data: (data || []).map(mapDbRecipe), error: null };
    } catch (err) {
      return {
        data: [],
        error: err instanceof Error ? err : new Error('Failed to load recipes'),
      };
    }
  },

  /**
   * Retrieves every favorited recipe for the current user.
   */
  async listFavorites(): Promise<{ data: Recipe[]; error: Error | null }> {
    try {
      const { data, error } = await supabase
        .from('recipes')
        .select('*')
        .eq('is_favorite', true)
        .order('updated_at', { ascending: false });

      if (error) {
        return { data: [], error };
      }

      return { data: (data || []).map(mapDbRecipe), error: null };
    } catch (err) {
      return {
        data: [],
        error: err instanceof Error ? err : new Error('Failed to load favorites'),
      };
    }
  },

  /**
   * Retrieves a single recipe by its unique ID.
   */
  async getRecipe(id: string): Promise<{ data: Recipe | null; error: Error | null }> {
    try {
      const { data, error } = await supabase
        .from('recipes')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error) {
        return { data: null, error };
      }

      if (!data) return { data: null, error: null };
      return { data: mapDbRecipe(data), error: null };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err : new Error('Failed to load recipe'),
      };
    }
  },

  /**
   * Creates a new recipe entry in a cookbook.
   */
  async createRecipe(input: CreateRecipeInput): Promise<{ data: Recipe | null; error: Error | null }> {
    try {
      const { data, error } = await supabase
        .from('recipes')
        .insert({
          book_id: input.bookId,
          title: input.title.trim(),
          ingredients: input.ingredients,
          instructions: input.instructions.trim(),
          prep_time: input.prepTime?.trim() || null,
          difficulty: input.difficulty || null,
          media_urls: input.mediaUrls || [],
          source_type: input.sourceType || 'manual',
          source_url: input.sourceUrl?.trim() || null,
          is_favorite: !!input.isFavorite,
        })
        .select()
        .single();

      if (error) {
        return { data: null, error };
      }

      return { data: mapDbRecipe(data), error: null };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err : new Error('Failed to create recipe'),
      };
    }
  },

  /**
   * Updates an existing recipe.
   */
  async updateRecipe(id: string, updates: UpdateRecipeInput): Promise<{ data: Recipe | null; error: Error | null }> {
    try {
      const dbUpdates: Record<string, any> = {
        updated_at: new Date().toISOString(),
      };
      if (updates.title !== undefined) dbUpdates.title = updates.title.trim();
      if (updates.ingredients !== undefined) dbUpdates.ingredients = updates.ingredients;
      if (updates.instructions !== undefined) dbUpdates.instructions = updates.instructions.trim();
      if (updates.prepTime !== undefined) dbUpdates.prep_time = updates.prepTime?.trim() || null;
      if (updates.difficulty !== undefined) dbUpdates.difficulty = updates.difficulty;
      if (updates.mediaUrls !== undefined) dbUpdates.media_urls = updates.mediaUrls;
      if (updates.sourceType !== undefined) dbUpdates.source_type = updates.sourceType;
      if (updates.sourceUrl !== undefined) dbUpdates.source_url = updates.sourceUrl?.trim() || null;
      if (updates.isFavorite !== undefined) dbUpdates.is_favorite = updates.isFavorite;

      const { data, error } = await supabase
        .from('recipes')
        .update(dbUpdates)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        return { data: null, error };
      }

      return { data: mapDbRecipe(data), error: null };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err : new Error('Failed to update recipe'),
      };
    }
  },

  /**
   * Deletes a recipe by its ID.
   */
  async deleteRecipe(id: string): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase
        .from('recipes')
        .delete()
        .eq('id', id);

      return { error };
    } catch (err) {
      return {
        error: err instanceof Error ? err : new Error('Failed to delete recipe'),
      };
    }
  },

  /**
   * Toggles the favorite status of a recipe.
   */
  async toggleFavorite(id: string, isFavorite: boolean): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase
        .from('recipes')
        .update({
          is_favorite: isFavorite,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id);

      return { error };
    } catch (err) {
      return {
        error: err instanceof Error ? err : new Error('Failed to toggle favorite'),
      };
    }
  },

  /**
   * Counts all recipes across all books owned by the current user.
   */
  async countTotalRecipes(): Promise<number> {
    try {
      const { count, error } = await supabase
        .from('recipes')
        .select('*', { count: 'exact', head: true });

      if (error) return 0;
      return count || 0;
    } catch {
      return 0;
    }
  },
};
