import { supabase } from '@/lib/supabase';
import { Book } from '@/shared/types';

export interface CreateBookInput {
  title: string;
  description?: string;
  coverImageUrl?: string;
}

export interface UpdateBookInput {
  title?: string;
  description?: string;
  coverImageUrl?: string;
}

export function mapDbBook(data: Record<string, any>): Book {
  return {
    id: data.id,
    title: data.title,
    description: data.description || undefined,
    coverImageUrl: data.cover_image_url || undefined,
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
