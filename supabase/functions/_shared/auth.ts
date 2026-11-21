// Caller identity and per-user rate limiting for the import functions.
import { createClient, type SupabaseClient, type User } from 'npm:@supabase/supabase-js@2';
import { HttpError } from './http.ts';

function serviceKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  const secretKeys = Deno.env.get('SUPABASE_SECRET_KEYS');
  if (secretKeys) {
    const parsed = JSON.parse(secretKeys) as Record<string, string>;
    if (parsed.default) return parsed.default;
  }
  throw new Error('No service role / secret key available to the function');
}

/** Admin client: bypasses RLS. Only used for the rate-limit table and import-temp cleanup. */
export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL') ?? '', serviceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function requireUser(req: Request, admin: SupabaseClient): Promise<User> {
  const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
  if (!token) throw new HttpError(401, 'unauthorized', 'Please sign in to import recipes.');
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'unauthorized', 'Your session has expired. Please sign in again.');
  return data.user;
}

export interface RateLimit {
  perHour: number;
  perDay: number;
}

/** Records one import attempt, refusing it when the user is over their limits. */
export async function consumeImportQuota(
  admin: SupabaseClient,
  userId: string,
  kind: 'link' | 'photo',
  limit: RateLimit
): Promise<void> {
  const now = Date.now();
  const since = (ms: number) => new Date(now - ms).toISOString();

  const count = async (fromIso: string) => {
    const { count, error } = await admin
      .from('import_requests')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .eq('kind', kind)
      .gte('created_at', fromIso);
    if (error) throw error;
    return count ?? 0;
  };

  if ((await count(since(60 * 60 * 1000))) >= limit.perHour) {
    throw new HttpError(429, 'rate_limited', 'You have imported a lot of recipes this hour. Please try again later.', {
      'Retry-After': '3600',
    });
  }
  if ((await count(since(24 * 60 * 60 * 1000))) >= limit.perDay) {
    throw new HttpError(429, 'rate_limited', 'You have reached today’s import limit. Please try again tomorrow.', {
      'Retry-After': '86400',
    });
  }

  const { error } = await admin.from('import_requests').insert({ user_id: userId, kind });
  if (error) throw error;
}
