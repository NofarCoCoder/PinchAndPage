// In-memory stand-in for the parts of Supabase the app uses (Auth, PostgREST,
// Storage, the search_recipes RPC and the two import Edge Functions), so the web build can be driven end-to-end without a real project.
// It also enforces "owner only" access the way the RLS policies do.
//
//   node e2e/mock-supabase.mjs [port]
import http from 'node:http';
import crypto from 'node:crypto';

const port = Number(process.argv[2] || process.env.MOCK_SUPABASE_PORT || 54329);

const users = new Map(); // email -> { id, email, password, user_metadata }
const sessions = new Map(); // access_token -> user id
const tables = { profiles: [], books: [], recipes: [], import_batches: [], import_jobs: [], share_links: [] };
const objects = new Map(); // "bucket/path" -> { body: Buffer, type }
export const log = [];

const b64url = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

function makeSession(user) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const accessToken = `${b64url({ alg: 'HS256', typ: 'JWT' })}.${b64url({
    sub: user.id,
    email: user.email,
    role: 'authenticated',
    aud: 'authenticated',
    exp,
    session_id: crypto.randomUUID(),
  })}.signature`;
  sessions.set(accessToken, user.id);
  return {
    access_token: accessToken,
    refresh_token: crypto.randomUUID(),
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: exp,
    user: publicUser(user),
  };
}

function publicUser(user) {
  return {
    id: user.id,
    aud: 'authenticated',
    role: 'authenticated',
    email: user.email,
    email_confirmed_at: new Date().toISOString(),
    app_metadata: { provider: 'email', providers: ['email'] },
    user_metadata: user.user_metadata ?? {},
    identities: [],
    created_at: new Date().toISOString(),
  };
}

function createUser(email, password, metadata = {}) {
  const user = { id: crypto.randomUUID(), email, password, user_metadata: metadata };
  users.set(email, user);
  // Mirrors the on_auth_user_created trigger.
  tables.profiles.push({
    id: user.id,
    username: metadata.username || email.split('@')[0],
    profile_picture: null,
    updated_at: new Date().toISOString(),
  });
  return user;
}

createUser('tester@pinchandpage.test', 'correct-horse', { username: 'tester' });
createUser('other@pinchandpage.test', 'battery-staple', { username: 'other' });

function currentUserId(req) {
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  return sessions.get(token) ?? null;
}

// Row-level security, same rules as the migrations.
function canSee(table, row, uid) {
  if (!uid) return false;
  if (table === 'profiles') return row.id === uid;
  if (table === 'books') return row.owner_id === uid;
  if (table === 'recipes') {
    const book = tables.books.find((b) => b.id === row.book_id);
    return !!book && book.owner_id === uid;
  }
  if (table === 'import_batches' || table === 'import_jobs' || table === 'share_links') return row.owner_id === uid;
  return false;
}

function applyFilters(rows, params) {
  let result = rows;
  for (const [key, raw] of params) {
    if (['select', 'order', 'limit', 'offset', 'on_conflict', 'columns'].includes(key)) continue;
    const [op, ...rest] = raw.split('.');
    const value = rest.join('.');
    if (op === 'eq') {
      result = result.filter((row) => String(row[key]) === value);
    } else if (op === 'is') {
      result = result.filter((row) => (value === 'null' ? row[key] == null : String(row[key]) === value));
    }
  }
  const order = params.get('order');
  if (order) {
    const [column, direction] = order.split('.');
    result = [...result].sort((a, b) => {
      const cmp = String(a[column]).localeCompare(String(b[column]));
      return direction === 'desc' ? -cmp : cmp;
    });
  }
  return result;
}

function withDefaults(table, row) {
  const now = new Date().toISOString();
  if (table === 'share_links') {
    return { token: crypto.randomBytes(20).toString('hex'), created_at: now, ...row };
  }
  if (table === 'books') {
    return { id: crypto.randomUUID(), description: null, cover_image_url: null, created_at: now, ...row };
  }
  if (table === 'recipes') {
    return {
      id: crypto.randomUUID(),
      ingredients: [],
      prep_time: null,
      difficulty: null,
      media_urls: [],
      tags: [],
      source_type: 'manual',
      source_url: null,
      is_favorite: false,
      created_at: now,
      updated_at: now,
      ...row,
    };
  }
  return { updated_at: now, ...row };
}

function send(res, status, body, headers = {}) {
  const payload = body === undefined ? '' : typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': Buffer.isBuffer(body) ? headers['Content-Type'] : 'application/json',
    ...headers,
  });
  res.end(payload);
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks)));
  });
}

function parseMultipart(buffer, contentType) {
  const boundary = /boundary=(.+)$/.exec(contentType)?.[1];
  if (!boundary) return null;
  const parts = buffer.toString('binary').split(`--${boundary}`);
  for (const part of parts) {
    const [rawHeaders, ...rest] = part.split('\r\n\r\n');
    if (!rawHeaders || !/filename=/.test(rawHeaders)) continue;
    const type = /Content-Type:\s*([^\r\n]+)/i.exec(rawHeaders)?.[1] ?? 'application/octet-stream';
    const content = rest.join('\r\n\r\n').replace(/\r\n$/, '');
    return { body: Buffer.from(content, 'binary'), type };
  }
  return null;
}

async function handleRest(req, res, table, params) {
  const uid = currentUserId(req);
  if (!uid) return send(res, 401, { message: 'JWT required' });
  if (!tables[table]) return send(res, 404, { message: `relation ${table} does not exist` });

  const wantsObject = (req.headers.accept || '').includes('vnd.pgrst.object');
  const prefer = req.headers.prefer || '';
  const visible = () => tables[table].filter((row) => canSee(table, row, uid));

  const respondRows = (rows, status = 200) => {
    if (wantsObject) {
      if (rows.length !== 1) {
        return send(res, 406, {
          code: 'PGRST116',
          message: 'JSON object requested, multiple (or no) rows returned',
          details: `The result contains ${rows.length} rows`,
        });
      }
      return send(res, status, rows[0]);
    }
    return send(res, status, rows);
  };

  if (req.method === 'GET' || req.method === 'HEAD') {
    const rows = applyFilters(visible(), params);
    if (prefer.includes('count=exact')) {
      res.setHeader('Content-Range', `0-${Math.max(rows.length - 1, 0)}/${rows.length}`);
    }
    if (req.method === 'HEAD') return send(res, 200, undefined);
    return respondRows(rows);
  }

  const body = JSON.parse((await readBody(req)).toString() || 'null');

  if (req.method === 'POST') {
    const incoming = Array.isArray(body) ? body : [body];
    const created = [];
    for (const raw of incoming) {
      const row = withDefaults(table, raw);
      if (!canSee(table, row, uid)) {
        return send(res, 403, { code: '42501', message: `new row violates row-level security policy for table "${table}"` });
      }
      const existing = table === 'profiles' ? tables.profiles.find((p) => p.id === row.id) : null;
      if (existing) {
        Object.assign(existing, row);
        created.push(existing);
      } else {
        tables[table].push(row);
        created.push(row);
      }
    }
    log.push({ op: 'insert', table, rows: created });
    if (prefer.includes('return=representation')) return respondRows(created, 201);
    return send(res, 201, undefined);
  }

  if (req.method === 'PATCH') {
    const targets = applyFilters(visible(), params);
    for (const row of targets) {
      const next = { ...row, ...body };
      if (!canSee(table, next, uid)) {
        return send(res, 403, { code: '42501', message: `new row violates row-level security policy for table "${table}"` });
      }
      Object.assign(row, body);
    }
    log.push({ op: 'update', table, count: targets.length, body });
    if (prefer.includes('return=representation')) return respondRows(targets);
    return send(res, 204, undefined);
  }

  if (req.method === 'DELETE') {
    const targets = new Set(applyFilters(visible(), params));
    tables[table] = tables[table].filter((row) => !targets.has(row));
    if (table === 'books') {
      const removed = new Set([...targets].map((b) => b.id));
      tables.recipes = tables.recipes.filter((r) => !removed.has(r.book_id)); // ON DELETE CASCADE
    }
    log.push({ op: 'delete', table, count: targets.size });
    return send(res, 204, undefined);
  }

  return send(res, 405, { message: 'method not allowed' });
}

async function handleStorage(req, res, rest) {
  // rest: object/<bucket>/<path> | object/sign/<bucket>/<path>
  const uid = currentUserId(req);
  const segments = rest.split('/');

  if (segments[1] === 'sign') {
    const key = decodeURIComponent(segments.slice(2).join('/'));
    if (req.method === 'POST') {
      if (!uid || key.split('/')[1] !== uid) return send(res, 400, { statusCode: '403', error: 'Unauthorized', message: 'Object not found' });
      if (!objects.has(key)) return send(res, 400, { statusCode: '404', error: 'not_found', message: 'Object not found' });
      const token = crypto.randomUUID();
      return send(res, 200, { signedURL: `/object/sign/${segments.slice(2).join('/')}?token=${token}` });
    }
    const object = objects.get(key);
    if (!object) return send(res, 404, { message: 'Object not found' });
    return send(res, 200, object.body, { 'Content-Type': object.type });
  }

  if (req.method === 'POST' && segments[0] === 'object') {
    if (!uid) return send(res, 400, { statusCode: '403', error: 'Unauthorized', message: 'invalid JWT' });
    const bucket = segments[1];
    const path = decodeURIComponent(segments.slice(2).join('/'));
    if (!['covers', 'recipe-media', 'import-temp'].includes(bucket)) return send(res, 400, { message: 'Bucket not found' });
    if (path.split('/')[0] !== uid) {
      return send(res, 400, { statusCode: '403', error: 'Unauthorized', message: 'new row violates row-level security policy' });
    }
    const raw = await readBody(req);
    const contentType = req.headers['content-type'] || '';
    const file = contentType.startsWith('multipart/') ? parseMultipart(raw, contentType) : { body: raw, type: contentType };
    objects.set(`${bucket}/${path}`, file);
    log.push({ op: 'upload', bucket, path, bytes: file.body.length, type: file.type });
    return send(res, 200, { Key: `${bucket}/${path}`, Id: crypto.randomUUID() });
  }

  return send(res, 404, { message: 'not found' });
}

// search_recipes(q): the caller's recipes whose title or ingredients contain q.
async function handleSearch(req, res) {
  const uid = currentUserId(req);
  if (!uid) return send(res, 401, { message: 'JWT expired' });
  const { q = '', tag_filter: tagFilter = [] } = JSON.parse((await readBody(req)).toString() || '{}');
  const needle = String(q).trim().toLowerCase();
  log.push({ op: 'rpc', fn: 'search_recipes', q: needle, tags: tagFilter });
  if (!needle && tagFilter.length === 0) return send(res, 200, []);
  const rows = tables.recipes
    .filter((row) => canSee('recipes', row, uid))
    .filter((row) => tagFilter.every((tag) => (row.tags || []).includes(tag)))
    .filter(
      (row) =>
        !needle ||
        row.title.toLowerCase().includes(needle) ||
        (row.ingredients || []).some((line) => String(line).toLowerCase().includes(needle)) ||
        (row.tags || []).some((tag) => String(tag).toLowerCase().includes(needle))
    )
    .slice(0, 50);
  return send(res, 200, rows);
}

const fnError = (res, status, code, message) => send(res, status, { error: { code, message } });

// Canned versions of the import functions (the real parsing is unit-tested separately).
async function handleFunction(req, res, name) {
  const uid = currentUserId(req);
  if (!uid) return fnError(res, 401, 'unauthorized', 'Your session has expired. Please sign in again.');
  const body = JSON.parse((await readBody(req)).toString() || '{}');
  log.push({ op: 'function', name, body });

  // Like the real "share" function: view what a link shares, or copy it into the caller's account.
  if (name === 'share') {
    const link = tables.share_links.find((row) => row.token === body.token);
    if (!link) return fnError(res, 404, 'not_found', 'This link doesn’t work any more. Ask for a new one.');
    const book = link.kind === 'book' ? tables.books.find((row) => row.id === link.target_id) : null;
    const recipe = link.kind === 'recipe' ? tables.recipes.find((row) => row.id === link.target_id) : null;
    const owned = (row) => tables.recipes.filter((r) => r.book_id === row.id);
    const asText = (r) => ({ title: r.title, prepTime: r.prep_time ?? null, ingredients: r.ingredients ?? [], instructions: r.instructions ?? '', tags: r.tags ?? [], photoUrl: null });
    if (body.action === 'view') {
      if (recipe) return send(res, 200, { kind: 'recipe', sharedBy: 'Test Cook', recipe: asText(recipe) });
      return send(res, 200, {
        kind: 'book',
        sharedBy: 'Test Cook',
        book: { title: book.title, description: book.description, coverUrl: null, recipeCount: owned(book).length, recipes: owned(book).map(asText) },
      });
    }
    const copyRecipe = (r, bookId) => {
      const { id: _id, book_id: _book, created_at: _c, updated_at: _u, ...rest } = r;
      const row = withDefaults('recipes', { ...rest, book_id: bookId, source_type: 'shared', media_urls: [] });
      tables.recipes.push(row);
      return row;
    };
    if (recipe) {
      const target = tables.books.find((row) => row.id === body.bookId && row.owner_id === uid);
      if (!target) return fnError(res, 403, 'not_your_book', 'Pick one of your own cookbooks.');
      return send(res, 200, { bookId: target.id, recipeId: copyRecipe(recipe, target.id).id });
    }
    const created = withDefaults('books', { owner_id: uid, title: book.title, description: book.description, cover_style: book.cover_style ?? null });
    tables.books.push(created);
    owned(book).forEach((r) => copyRecipe(r, created.id));
    return send(res, 200, { bookId: created.id });
  }

  if (name === 'import-link') {
    if (String(body.url).includes('no-recipe')) {
      return fnError(res, 422, 'no_structured_recipe', 'We couldn’t find a recipe on that page. You can type it in instead.');
    }
    return send(res, 200, {
      method: 'structured',
      draft: {
        title: 'Imported Menemen',
        ingredients: ['4 eggs', '1 can crushed tomatoes', '1 tsp cumin'],
        instructions: 'Simmer the tomatoes with cumin.\nCrack in the eggs and cover until set.',
        prepTime: '25 min',
        tags: ['vegetarian', 'ready-30'],
        sourceType: 'link',
        sourceUrl: body.url,
      },
    });
  }

  if (name === 'import-photo') {
    const paths = Array.isArray(body.paths) ? body.paths : [];
    if (!paths.length) return fnError(res, 400, 'no_photos', 'Add at least one photo of the recipe.');
    for (const path of paths) {
      if (String(path).split('/')[0] !== uid) return fnError(res, 403, 'forbidden', 'Those photos can’t be read.');
      if (!objects.has(`import-temp/${path}`)) return fnError(res, 404, 'photo_missing', 'One of the photos didn’t upload.');
    }
    for (const path of paths) objects.delete(`import-temp/${path}`); // the real function always cleans up
    return send(res, 200, {
      method: 'ai',
      pages: paths.length,
      draft: {
        title: 'Grandma’s Rugelach',
        ingredients: ['2 cups flour', '200g cream cheese', 'apricot jam'],
        instructions: 'Make the dough and chill it.\nRoll, fill and bake at 180°C.',
        sourceType: 'photo',
        confidence: { title: 'high', ingredients: 'low', instructions: 'medium' },
      },
    });
  }
  if (name === 'import-batch') {
    if (body.action === 'start') {
      const count = Number(body.count);
      if (!(count >= 1 && count <= 100)) return fnError(res, 400, 'too_many_photos', 'Choose up to 100 photos at a time.');
      const book = tables.books.find((b) => b.id === body.bookId && b.owner_id === uid);
      if (!book) return fnError(res, 404, 'book_not_found', 'Choose one of your cookbooks.');
      const batch = { id: crypto.randomUUID(), owner_id: uid, book_id: book.id, total: count, created_at: new Date().toISOString(), finished_at: null, seen_at: null };
      tables.import_batches.push(batch);
      const paths = Array.from({ length: count }, (_, i) => `${uid}/bulk/${batch.id}/${i + 1}.jpg`);
      paths.forEach((path, i) => tables.import_jobs.push({ id: crypto.randomUUID(), batch_id: batch.id, owner_id: uid, position: i + 1, path, status: 'waiting' }));
      return send(res, 200, { batchId: batch.id, paths });
    }
    return fnError(res, 400, 'bad_request', 'Unknown action.');
  }
  if (name === 'import-text') {
    const text = String(body.text ?? '').trim();
    if (text.length < 20) return fnError(res, 400, 'text_too_short', 'Paste the whole recipe: its ingredients and how to make it.');
    // Canned split (the real splitting is unit-tested): first line is the title.
    const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
    return send(res, 200, {
      draft: {
        title: lines[0],
        ingredients: ['3 bananas', '2 cups flour'],
        instructions: 'Mash and bake 55 minutes.',
        confidence: { title: 'high', ingredients: 'high', instructions: 'high' },
      },
      method: 'ai',
    });
  }
  if (name === 'import-video') {
    const path = String(body.path ?? '');
    if (!path.startsWith(`${uid}/`) || !objects.has(`import-temp/${path}`)) {
      return fnError(res, 404, 'video_missing', 'The video didn’t upload. Please try again.');
    }
    objects.delete(`import-temp/${path}`); // the real function always cleans up
    return send(res, 200, {
      draft: {
        title: 'Spoken Pasta',
        ingredients: ['200g spaghetti', '2 cloves garlic', 'olive oil'],
        instructions: 'Boil the spaghetti 9 minutes.\nFry the garlic in olive oil.\nToss together.',
        confidence: { title: 'high', ingredients: 'low', instructions: 'medium' },
      },
      method: 'video',
    });
  }
  if (name === 'delete-account') {
    if (body.confirm !== true) return fnError(res, 400, 'not_confirmed', 'Confirm that you want to delete your account.');
    // Same effect as the real function: files under "<uid>/", then the user (tables cascade).
    for (const key of [...objects.keys()]) {
      if (key.split('/')[1] === uid) objects.delete(key);
    }
    const bookIds = new Set(tables.books.filter((b) => b.owner_id === uid).map((b) => b.id));
    tables.recipes = tables.recipes.filter((r) => !bookIds.has(r.book_id));
    tables.books = tables.books.filter((b) => b.owner_id !== uid);
    tables.profiles = tables.profiles.filter((p) => p.id !== uid);
    for (const [email, user] of users) if (user.id === uid) users.delete(email);
    for (const [token, owner] of sessions) if (owner === uid) sessions.delete(token);
    return send(res, 200, { deleted: true });
  }
  return fnError(res, 404, 'not_found', `mock: no function ${name}`);
}

// Stands in for the import-worker: each progress check reads one uploaded photo.
function runMockWorker() {
  const job = tables.import_jobs.find((j) => j.status === 'waiting' && objects.has(`import-temp/${j.path}`));
  if (!job) return;
  const batch = tables.import_batches.find((b) => b.id === job.batch_id);
  objects.delete(`import-temp/${job.path}`);
  if (job.position === 2) {
    job.status = 'not_recipe'; // the second photo of every batch "has no recipe"
  } else {
    const recipe = withDefaults('recipes', {
      book_id: batch.book_id,
      title: `Photo recipe ${job.position}`,
      ingredients: ['2 cups flour', '1 cup milk'],
      instructions: 'Mix.\nBake 30 minutes.',
      source_type: 'photo',
      needs_review: true,
    });
    tables.recipes.push(recipe);
    job.status = 'done';
    job.recipe_id = recipe.id;
  }
  if (!tables.import_jobs.some((j) => j.batch_id === batch.id && j.status === 'waiting')) batch.finished_at = new Date().toISOString();
}

async function handleImportProgress(req, res) {
  const uid = currentUserId(req);
  if (!uid) return send(res, 401, { message: 'JWT required' });
  runMockWorker();
  const rows = tables.import_batches
    .filter((b) => b.owner_id === uid && !b.seen_at)
    .map((b) => {
      const jobs = tables.import_jobs.filter((j) => j.batch_id === b.id);
      const count = (status) => jobs.filter((j) => j.status === status).length;
      return { batch_id: b.id, book_id: b.book_id, total: b.total, done: count('done'), not_recipe: count('not_recipe'), failed: count('failed'), created_at: b.created_at, finished_at: b.finished_at };
    });
  return send(res, 200, rows);
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', req.headers.origin || '*');
  res.setHeader('Access-Control-Allow-Headers', req.headers['access-control-request-headers'] || '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,HEAD,OPTIONS');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Range, X-Total-Count');
  if (req.method === 'OPTIONS') return send(res, 204, undefined);

  const url = new URL(req.url, `http://localhost:${port}`);
  const path = url.pathname;

  try {
    if (path === '/__log') return send(res, 200, { log, tables, objects: [...objects.keys()] });
    // Test hook: pretend the person clicked the link in their confirmation email.
    if (path === '/__confirm') {
      const user = users.get(url.searchParams.get('email'));
      if (user) user.confirmed = true;
      return send(res, 200, { confirmed: !!user });
    }

    if (path === '/auth/v1/token') {
      const body = JSON.parse((await readBody(req)).toString() || '{}');
      if (url.searchParams.get('grant_type') === 'password') {
        const user = users.get(body.email);
        if (!user || user.password !== body.password) {
          return send(res, 400, { code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' });
        }
        if (user.confirmed === false) {
          return send(res, 400, { code: 400, error_code: 'email_not_confirmed', msg: 'Email not confirmed' });
        }
        return send(res, 200, makeSession(user));
      }
      return send(res, 400, { error_code: 'refresh_token_not_found', msg: 'Invalid Refresh Token' });
    }
    if (path === '/auth/v1/signup') {
      const body = JSON.parse((await readBody(req)).toString() || '{}');
      if (users.has(body.email)) return send(res, 422, { error_code: 'user_already_exists', msg: 'User already registered' });
      const user = createUser(body.email, body.password, body.data);
      // Like the live project, where "Confirm email" is on: addresses with "+confirm"
      // get no session, only the user, until the emailed link is opened.
      if (body.email.includes('+confirm')) {
        user.confirmed = false;
        log.push({ op: 'confirmation-email', email: body.email, redirect: body.options?.email_redirect_to ?? url.searchParams.get('redirect_to') });
        return send(res, 200, publicUser(user));
      }
      return send(res, 200, makeSession(user));
    }
    if (path === '/auth/v1/resend') {
      const body = JSON.parse((await readBody(req)).toString() || '{}');
      log.push({ op: 'confirmation-email', email: body.email, resent: true });
      return send(res, 200, {});
    }
    if (path === '/auth/v1/user') {
      const uid = currentUserId(req);
      const user = [...users.values()].find((u) => u.id === uid);
      if (!user) return send(res, 401, { error_code: 'bad_jwt', msg: 'invalid JWT' });
      return send(res, 200, publicUser(user));
    }
    if (path === '/auth/v1/logout') {
      sessions.delete((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
      return send(res, 204, undefined);
    }
    if (path === '/rest/v1/rpc/search_recipes') return handleSearch(req, res);
    if (path === '/rest/v1/rpc/my_import_progress') return handleImportProgress(req, res);
    if (path.startsWith('/functions/v1/')) return handleFunction(req, res, path.slice('/functions/v1/'.length));
    if (path.startsWith('/rest/v1/')) {
      return handleRest(req, res, path.slice('/rest/v1/'.length), url.searchParams);
    }
    if (path.startsWith('/storage/v1/')) {
      return handleStorage(req, res, path.slice('/storage/v1/'.length));
    }
    return send(res, 404, { message: `mock: no route for ${req.method} ${path}` });
  } catch (error) {
    return send(res, 500, { message: String(error) });
  }
});

server.listen(port, () => console.log(`mock supabase listening on http://localhost:${port}`));
