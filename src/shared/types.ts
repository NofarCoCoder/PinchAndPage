import { z } from 'zod';

/**
 * Represents a user profile.
 */
export const ProfileSchema = z.object({
  id: z.string(),
  username: z.string().min(3).max(20),
  profilePicture: z.string().optional(),
  createdAt: z.date().default(() => new Date()),
});

export type Profile = z.infer<typeof ProfileSchema>;

/**
 * Represents a collection of recipes (e.g., "Grandpa's Traditional").
 */
export const BookSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(100),
  description: z.string().optional(),
  coverImageUrl: z.string().optional(),
  ownerId: z.string(),
  createdAt: z.date().default(() => new Date()),
});

export type Book = z.infer<typeof BookSchema>;

/**
 * Represents a single recipe entry.
 */
export const RecipeSchema = z.object({
  id: z.string(),
  bookId: z.string(),
  title: z.string().min(1).max(100),
  ingredients: z.array(z.string()),
  instructions: z.string(),
  prepTime: z.string().optional(),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']).optional(),
  mediaUrls: z.array(z.string()).optional(),
  sourceType: z.enum(['manual', 'link', 'photo']),
  sourceUrl: z.string().optional(),
  isFavorite: z.boolean().default(false),
  createdAt: z.date().default(() => new Date()),
  updatedAt: z.date().default(() => new Date()),
});

export type Recipe = z.infer<typeof RecipeSchema>;

/**
 * Represents a single ingredient line.
 */
export const IngredientSchema = z.string();
export type Ingredient = z.infer<typeof IngredientSchema>;

/**
 * The intermediate representation for a recipe imported from an external source.
 * This is used as the standard return shape for all import functions (Link, Photo, etc.).
 */
export const DraftConfidenceSchema = z.enum(['high', 'medium', 'low']);

export const RecipeDraftSchema = z.object({
  title: z.string(),
  ingredients: z.array(z.string()),
  instructions: z.string(),
  prepTime: z.string().optional(),
  difficulty: z.enum(['Easy', 'Medium', 'Hard']).optional(),
  // Optional extras an import source may add; the review screen uses them.
  sourceType: z.enum(['link', 'photo']).optional(),
  sourceUrl: z.string().optional(),
  imageUrl: z.string().optional(),
  confidence: z
    .object({
      title: DraftConfidenceSchema.optional(),
      ingredients: DraftConfidenceSchema.optional(),
      instructions: DraftConfidenceSchema.optional(),
      prepTime: DraftConfidenceSchema.optional(),
    })
    .optional(),
});

export type RecipeDraft = z.infer<typeof RecipeDraftSchema>;
