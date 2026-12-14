// delete-account: permanently deletes the signed-in user's account.
//  1. Removes every file they uploaded (all buckets keep files under "<user-id>/…").
//  2. Deletes the auth user. The database cascades from auth.users: profile →
//     cookbooks → recipes, plus the import rate-limit rows.
// The caller must send { "confirm": true } so a stray request can't delete anything.
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { adminClient, requireUser } from '../_shared/auth.ts';
import { corsHeaders, errorResponse, HttpError, json, readJson } from '../_shared/http.ts';

const BUCKETS = ['covers', 'recipe-media', 'import-temp'];
const PAGE = 1000;

/** Every file path under `prefix`, walking sub-folders. */
async function listFiles(admin: SupabaseClient, bucket: string, prefix: string): Promise<string[]> {
  const files: string[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: PAGE, offset });
    if (error) throw new HttpError(500, 'storage_list_failed', 'Your files couldn’t be removed. Please try again.');
    for (const item of data ?? []) {
      const path = `${prefix}/${item.name}`;
      // Folders come back without an id.
      if (item.id) files.push(path);
      else files.push(...(await listFiles(admin, bucket, path)));
    }
    if (!data || data.length < PAGE) break;
  }
  return files;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: { code: 'method_not_allowed', message: 'Use POST.' } }, 405);

  try {
    const admin = adminClient();
    const user = await requireUser(req, admin);
    const body = await readJson<{ confirm?: unknown }>(req);
    if (body.confirm !== true) {
      throw new HttpError(400, 'not_confirmed', 'Confirm that you want to delete your account.');
    }

    let removedFiles = 0;
    for (const bucket of BUCKETS) {
      const files = await listFiles(admin, bucket, user.id);
      for (let i = 0; i < files.length; i += PAGE) {
        const batch = files.slice(i, i + PAGE);
        const { error } = await admin.storage.from(bucket).remove(batch);
        if (error) throw new HttpError(500, 'storage_remove_failed', 'Your files couldn’t be removed. Please try again.');
        removedFiles += batch.length;
      }
    }

    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw new HttpError(500, 'delete_failed', 'Your account couldn’t be deleted. Please try again.');

    return json({ deleted: true, removedFiles });
  } catch (error) {
    return errorResponse(error);
  }
});
