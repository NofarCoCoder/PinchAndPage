// share: someone opened a Pinch & Page link to another person's cookbook or recipe.
//   { action: "view", token }            → what the link shares, with short-lived photo links
//   { action: "copy", token, bookId? }   → a copy in the caller's own account (a recipe needs
//                                           one of the caller's cookbooks); photos are copied too
// Only signed-in people can use a link. The owner's own rows are never changed, and a
// link only ever reveals the one cookbook or recipe its owner chose to share.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { adminClient, requireUser } from '../_shared/auth.ts';
import { corsHeaders, errorResponse, HttpError, json, readJson } from '../_shared/http.ts';

const TOKEN = /^[0-9a-f]{32,64}$/;
const UUID = /^[0-9a-f-]{36}$/i;
const COPIES_PER_HOUR = 30;
const PREVIEW_RECIPES = 60;
const SIGNED_SECONDS = 60 * 60;
const MEDIA_BUCKETS = ['covers', 'recipe-media'];

type Row = Record<string, unknown>;
interface Link {
  owner_id: string;
  kind: 'book' | 'recipe';
  target_id: string;
}

/** The storage bucket and path behind one of our stored media URLs, if it belongs to `ownerId`. */
function storagePath(url: unknown, ownerId: string): { bucket: string; path: string } | null {
  if (typeof url !== 'string') return null;
  const match = url.match(/\/storage\/v1\/object\/(?:public|sign|authenticated)\/([^/]+)\/([^?]+)/);
  if (!match || !MEDIA_BUCKETS.includes(match[1])) return null;
  const path = match[2].split('/').map(decodeURIComponent).join('/');
  if (!path.startsWith(`${ownerId}/`) || path.includes('..')) return null;
  return { bucket: match[1], path };
}

function publicUrl(bucket: string, path: string): string {
  const base = Deno.env.get('SUPABASE_URL') ?? '';
  return `${base}/storage/v1/object/public/${bucket}/${path.split('/').map(encodeURIComponent).join('/')}`;
}

async function signedUrl(admin: SupabaseClient, url: unknown, ownerId: string): Promise<string | null> {
  const where = storagePath(url, ownerId);
  if (!where) return null;
  const { data } = await admin.storage.from(where.bucket).createSignedUrl(where.path, SIGNED_SECONDS);
  return data?.signedUrl ?? null;
}

/** Copies one of the owner's files into the caller's folder; null when it can't be copied. */
async function copyFile(admin: SupabaseClient, url: unknown, ownerId: string, callerId: string, folder: string): Promise<string | null> {
  const where = storagePath(url, ownerId);
  if (!where) return null;
  const name = where.path.split('/').pop() ?? 'photo.jpg';
  const target = `${callerId}/${folder}/${name}`;
  const { error } = await admin.storage.from(where.bucket).copy(where.path, target);
  return error ? null : publicUrl(where.bucket, target);
}

async function findLink(admin: SupabaseClient, token: unknown): Promise<Link> {
  if (typeof token !== 'string' || !TOKEN.test(token)) throw new HttpError(404, 'not_found', 'This link doesn’t work. Ask for a new one.');
  const { data, error } = await admin.from('share_links').select('owner_id, kind, target_id').eq('token', token).maybeSingle();
  if (error) throw new HttpError(500, 'lookup_failed', 'Something went wrong. Please try again.');
  if (!data) throw new HttpError(404, 'not_found', 'This link doesn’t work any more. Ask for a new one.');
  return data as Link;
}

async function loadBook(admin: SupabaseClient, link: Link): Promise<{ book: Row; recipes: Row[] }> {
  const { data: book } = await admin.from('books').select('*').eq('id', link.target_id).eq('owner_id', link.owner_id).maybeSingle();
  if (!book) throw new HttpError(404, 'gone', 'This cookbook was deleted.');
  const { data: recipes } = await admin.from('recipes').select('*').eq('book_id', link.target_id).order('created_at', { ascending: true });
  return { book, recipes: recipes ?? [] };
}

async function loadRecipe(admin: SupabaseClient, link: Link): Promise<Row> {
  const { data: recipe } = await admin.from('recipes').select('*, books!inner(owner_id)').eq('id', link.target_id).maybeSingle();
  const owner = (recipe?.books as { owner_id?: string } | undefined)?.owner_id;
  if (!recipe || owner !== link.owner_id) throw new HttpError(404, 'gone', 'This recipe was deleted.');
  return recipe;
}

async function sharedBy(admin: SupabaseClient, ownerId: string): Promise<string | null> {
  const { data } = await admin.from('profiles').select('username').eq('id', ownerId).maybeSingle();
  return (data?.username as string | undefined) || null;
}

function recipeText(recipe: Row) {
  return {
    title: recipe.title,
    prepTime: recipe.prep_time ?? null,
    difficulty: recipe.difficulty ?? null,
    ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients : [],
    instructions: recipe.instructions ?? '',
    tags: Array.isArray(recipe.tags) ? recipe.tags : [],
  };
}

async function view(admin: SupabaseClient, link: Link) {
  const by = await sharedBy(admin, link.owner_id);
  if (link.kind === 'recipe') {
    const recipe = await loadRecipe(admin, link);
    const media = Array.isArray(recipe.media_urls) ? recipe.media_urls : [];
    return { kind: 'recipe', sharedBy: by, recipe: { ...recipeText(recipe), photoUrl: await signedUrl(admin, media[0], link.owner_id) } };
  }
  const { book, recipes } = await loadBook(admin, link);
  const listed = await Promise.all(
    recipes.slice(0, PREVIEW_RECIPES).map(async (recipe) => ({
      title: recipe.title,
      prepTime: recipe.prep_time ?? null,
      photoUrl: await signedUrl(admin, (recipe.media_urls as unknown[] | null)?.[0], link.owner_id),
    }))
  );
  return {
    kind: 'book',
    sharedBy: by,
    book: {
      title: book.title,
      description: book.description ?? null,
      coverStyle: book.cover_style ?? null,
      coverUrl: await signedUrl(admin, book.cover_image_url, link.owner_id),
      recipeCount: recipes.length,
      recipes: listed,
    },
  };
}

/** A recipe row for the caller's book, with its photos copied into the caller's folder. */
async function copiedRecipe(admin: SupabaseClient, recipe: Row, link: Link, callerId: string, bookId: string, folder: string): Promise<Row> {
  const media: string[] = [];
  for (const url of (Array.isArray(recipe.media_urls) ? recipe.media_urls : []).slice(0, 30)) {
    const copied = await copyFile(admin, url, link.owner_id, callerId, folder);
    if (copied) media.push(copied);
  }
  return {
    book_id: bookId,
    title: recipe.title,
    ingredients: recipe.ingredients ?? [],
    instructions: recipe.instructions ?? '',
    prep_time: recipe.prep_time ?? null,
    difficulty: recipe.difficulty ?? null,
    tags: recipe.tags ?? [],
    ingredient_steps: recipe.ingredient_steps ?? null,
    tile_color: recipe.tile_color ?? null,
    source_type: 'shared',
    source_url: recipe.source_url ?? null,
    media_urls: media,
  };
}

async function consumeCopyQuota(admin: SupabaseClient, userId: string) {
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count } = await admin.from('import_requests').select('id', { count: 'exact', head: true })
    .eq('user_id', userId).eq('kind', 'share').gte('created_at', since);
  if ((count ?? 0) >= COPIES_PER_HOUR) throw new HttpError(429, 'rate_limited', 'You’ve added a lot of shared recipes this hour. Try again later.');
  const { error } = await admin.from('import_requests').insert({ user_id: userId, kind: 'share' });
  if (error) throw new HttpError(429, 'rate_limited', 'Too many people are adding recipes right now. Try again later.');
}

async function copy(admin: SupabaseClient, link: Link, callerId: string, bookId: unknown) {
  await consumeCopyQuota(admin, callerId);
  const folder = `shared-${crypto.randomUUID().slice(0, 8)}`;

  if (link.kind === 'recipe') {
    if (typeof bookId !== 'string' || !UUID.test(bookId)) throw new HttpError(400, 'book_required', 'Pick one of your cookbooks for this recipe.');
    const { data: target } = await admin.from('books').select('id').eq('id', bookId).eq('owner_id', callerId).maybeSingle();
    if (!target) throw new HttpError(403, 'not_your_book', 'Pick one of your own cookbooks.');
    const row = await copiedRecipe(admin, await loadRecipe(admin, link), link, callerId, bookId, folder);
    const { data, error } = await admin.from('recipes').insert(row).select('id').single();
    if (error) throw new HttpError(400, 'copy_failed', error.message.includes('recipe_limit') ? 'That cookbook is full (1,000 recipes).' : 'The recipe couldn’t be added. Please try again.');
    return { recipeId: data.id, bookId };
  }

  const { book, recipes } = await loadBook(admin, link);
  const { data: created, error } = await admin.from('books').insert({
    owner_id: callerId,
    title: book.title,
    description: book.description ?? null,
    cover_style: book.cover_style ?? null,
    cover_image_url: await copyFile(admin, book.cover_image_url, link.owner_id, callerId, folder),
  }).select('id').single();
  if (error || !created) throw new HttpError(400, 'copy_failed', error?.message.includes('cookbook_limit') ? 'You already have 300 cookbooks.' : 'The cookbook couldn’t be added. Please try again.');
  const rows = [];
  for (const recipe of recipes.slice(0, 1000)) rows.push(await copiedRecipe(admin, recipe, link, callerId, created.id, folder));
  if (rows.length) {
    const { error: recipesError } = await admin.from('recipes').insert(rows);
    if (recipesError) {
      await admin.from('books').delete().eq('id', created.id);
      throw new HttpError(400, 'copy_failed', 'The cookbook couldn’t be added. Please try again.');
    }
  }
  return { bookId: created.id };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: { code: 'method_not_allowed', message: 'Use POST.' } }, 405);
  try {
    const admin = adminClient();
    const user = await requireUser(req, admin);
    const body = await readJson<{ action?: unknown; token?: unknown; bookId?: unknown }>(req);
    const link = await findLink(admin, body.token);
    if (body.action === 'view') return json(await view(admin, link));
    if (body.action === 'copy') return json(await copy(admin, link, user.id, body.bookId));
    throw new HttpError(400, 'bad_action', 'Unknown action.');
  } catch (error) {
    return errorResponse(error);
  }
});
