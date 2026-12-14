import { supabase } from '@/lib/supabase';
import { Book, BookmarkSchema, CoverStyleSchema, type Bookmark, type CoverStyle } from '@/shared/types';

export interface CreateBookInput {
  title: string;
  description?: string;
  coverImageUrl?: string;
  coverStyle?: CoverStyle;
}

export interface UpdateBookInput {
  title?: string;
  description?: string;
  coverImageUrl?: string;
  coverStyle?: CoverStyle;
}

/** A stored cover design, ignoring anything this version of the app doesn't understand. */
function readCoverStyle(value: unknown): CoverStyle | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const parsed = CoverStyleSchema.safeParse(value);
  if (parsed.success) return parsed.data;
  // Keep the fields that are still valid.
  const kept: Record<string, unknown> = {};
  for (const [key, field] of Object.entries(value as Record<string, unknown>)) {
    const one = CoverStyleSchema.safeParse({ [key]: field });
    if (one.success && key in one.data) kept[key] = field;
  }
  return Object.keys(kept).length ? (kept as CoverStyle) : undefined;
}

/** A saved bookmark, or nothing when it is missing or not in a shape this app knows. */
export function readBookmark(value: unknown): Bookmark | undefined {
  const parsed = BookmarkSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}

export function mapDbBook(data: Record<string, any>): Book {
  return {
    id: data.id,
    title: data.title,
    description: data.description || undefined,
    coverImageUrl: data.cover_image_url || undefined,
    coverStyle: readCoverStyle(data.cover_style),
    isFavorite: Boolean(data.is_favorite),
    bookmark: readBookmark(data.bookmark),
    position: typeof data.position === 'number' ? data.position : undefined,
    ownerId: data.owner_id,
    createdAt: data.created_at ? new Date(data.created_at) : new Date(),
  };
}

export const bookService = {
  /**
   * Retrieves all books owned by the current authenticated user.
   */
  async listBooks(): Promise<{ data: Book[]; error: Error | null }> {
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        return { data: [], error: userError || new Error('User not authenticated') };
      }

      const { data, error } = await supabase
        .from('books')
        .select('*')
        .eq('owner_id', user.id)
        .order('created_at', { ascending: false });

      if (error) {
        return { data: [], error };
      }

      const books = (data || []).map(mapDbBook);
      return { data: books, error: null };
    } catch (err) {
      return {
        data: [],
        error: err instanceof Error ? err : new Error('Failed to retrieve books'),
      };
    }
  },

  /**
   * Retrieves a single book by ID.
   */
  async getBook(id: string): Promise<{ data: Book | null; error: Error | null }> {
    try {
      const { data, error } = await supabase
        .from('books')
        .select('*')
        .eq('id', id)
        .maybeSingle();

      if (error) {
        return { data: null, error };
      }

      if (!data) return { data: null, error: null };
      return { data: mapDbBook(data), error: null };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err : new Error('Failed to retrieve book'),
      };
    }
  },

  /**
   * Creates a new cookbook in the user's archive.
   */
  async createBook(input: CreateBookInput): Promise<{ data: Book | null; error: Error | null }> {
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) {
        return { data: null, error: userError || new Error('User not authenticated') };
      }

      const { data, error } = await supabase
        .from('books')
        .insert({
          title: input.title.trim(),
          description: input.description?.trim() || null,
          cover_image_url: input.coverImageUrl?.trim() || null,
          cover_style: input.coverStyle ?? null,
          owner_id: user.id,
        })
        .select()
        .single();

      if (error) {
        return { data: null, error };
      }

      return { data: mapDbBook(data), error: null };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err : new Error('Failed to create book'),
      };
    }
  },

  /**
   * Updates an existing book.
   */
  async updateBook(id: string, updates: UpdateBookInput): Promise<{ data: Book | null; error: Error | null }> {
    try {
      const dbUpdates: Record<string, any> = {};
      if (updates.title !== undefined) dbUpdates.title = updates.title.trim();
      if (updates.description !== undefined) dbUpdates.description = updates.description.trim();
      if (updates.coverImageUrl !== undefined) dbUpdates.cover_image_url = updates.coverImageUrl;
      if (updates.coverStyle !== undefined) dbUpdates.cover_style = updates.coverStyle;

      const { data, error } = await supabase
        .from('books')
        .update(dbUpdates)
        .eq('id', id)
        .select()
        .single();

      if (error) {
        return { data: null, error };
      }

      return { data: mapDbBook(data), error: null };
    } catch (err) {
      return {
        data: null,
        error: err instanceof Error ? err : new Error('Failed to update book'),
      };
    }
  },

  /** Marks a cookbook as a favorite, or not. */
  async setFavorite(id: string, isFavorite: boolean): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase.from('books').update({ is_favorite: isFavorite }).eq('id', id);
      return { error };
    } catch (err) {
      return { error: err instanceof Error ? err : new Error('Failed to update book') };
    }
  },

  /** Leaves the ribbon on a recipe page (or takes it out, with null). */
  async setBookmark(id: string, bookmark: Bookmark | null): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase.from('books').update({ bookmark }).eq('id', id);
      return { error };
    } catch (err) {
      return { error: err instanceof Error ? err : new Error('Failed to save the bookmark') };
    }
  },

  /** Saves the owner's shelf order: the books in `orderedIds` get positions 0, 1, 2… */
  async saveOrder(orderedIds: string[]): Promise<{ error: Error | null }> {
    try {
      const results = await Promise.all(
        orderedIds.map((id, position) => supabase.from('books').update({ position }).eq('id', id))
      );
      const failed = results.find((result) => result.error);
      return { error: failed?.error ?? null };
    } catch (err) {
      return { error: err instanceof Error ? err : new Error('Failed to save the order') };
    }
  },

  /**
   * Deletes a book from the user's archive.
   */
  async deleteBook(id: string): Promise<{ error: Error | null }> {
    try {
      const { error } = await supabase
        .from('books')
        .delete()
        .eq('id', id);

      return { error };
    } catch (err) {
      return {
        error: err instanceof Error ? err : new Error('Failed to delete book'),
      };
    }
  },
};
