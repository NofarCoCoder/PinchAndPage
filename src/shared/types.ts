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

/** Fonts a cover title can use (all have Hebrew). */
export const COVER_FONTS = ['classic', 'modern', 'elegant', 'handwritten', 'bold'] as const;
/** How a photo sits on a cover: the whole cover, framed on the cloth, or the top half. */
export const COVER_PHOTO_LAYOUTS = ['full', 'framed', 'top'] as const;

/**
 * A cookbook cover's design. Every field is optional: a missing color falls back
 * to a stable cloth color, a missing font to the classic serif.
 */
export const CoverStyleSchema = z.object({
  /** Cloth color as #RRGGBB. */
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  font: z.enum(COVER_FONTS).optional(),
  photo: z.enum(COVER_PHOTO_LAYOUTS).optional(),
  /** A short line under the title, e.g. "Family recipes since 1962". */
  text: z.string().max(60).optional(),
  /** With a whole-cover photo: write the title (and text) on the photo. */
  titleOnPhoto: z.boolean().optional(),
});

export type CoverStyle = z.infer<typeof CoverStyleSchema>;
export type CoverFont = (typeof COVER_FONTS)[number];
export type CoverPhotoLayout = (typeof COVER_PHOTO_LAYOUTS)[number];

/** Ribbon colors a bookmark can have. */
export const BOOKMARK_COLORS = ['#A23B3B', '#C2A16B', '#263B73', '#3D7A5B', '#6B3A75', '#1F1F1F'] as const;

/** Where the owner left a ribbon in a cookbook: a recipe page, in a color they chose. */
export const BookmarkSchema = z.object({
  recipeId: z.string().min(1).max(64),
  color: z.enum(BOOKMARK_COLORS),
});
export type Bookmark = z.infer<typeof BookmarkSchema>;

/**
 * Represents a collection of recipes (e.g., "Grandpa's Traditional").
 */
export const BookSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(100),
  description: z.string().optional(),
  coverImageUrl: z.string().optional(),
  coverStyle: CoverStyleSchema.optional(),
  isFavorite: z.boolean().default(false),
  /** The owner's ribbon, if they left one. */
  bookmark: BookmarkSchema.optional(),
  /** The owner's own shelf order (lower first); unset until they arrange the shelf. */
  position: z.number().int().optional(),
  ownerId: z.string(),
  createdAt: z.date().default(() => new Date()),
});

export type Book = z.infer<typeof BookSchema>;

/** The longest ingredient line, so each one fits its row. */
export const INGREDIENT_MAX_LENGTH = 80;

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
  /** Built-in tag keys (e.g. 'gluten-free') and the person's own tags. */
  tags: z.array(z.string()).default([]),
  sourceType: z.enum(['manual', 'link', 'photo']),
  sourceUrl: z.string().optional(),
  isFavorite: z.boolean().default(false),
  /** Color of the recipe's square in a cookbook (#RRGGBB); unset = photo or a stable color. */
  tileColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  /**
   * The step each ingredient is used in, in ingredient order: a step number
   * (1-based), 0 = not tied to one step, null = worked out from the step text.
   */
  ingredientSteps: z.array(z.number().int().min(0).nullable()).optional(),
  /** Read from a photo in bulk and not checked by the person yet. */
  needsReview: z.boolean().optional(),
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
  tags: z.array(z.string()).optional(),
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
