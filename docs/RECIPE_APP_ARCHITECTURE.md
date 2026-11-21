# Recipe Book App Name Pinch & Page: Architecture

Status: draft v1. Nothing here is final; open questions are listed in section 17.

---

## 1. Vision and principles

A digital archive that turns physical, handwritten and online recipes into structured, beautiful "Books" that families can share.

Design principles:

1. **The Grandma test.** Every core action (open a book, read a recipe, cook, share) must work for someone who isn't tech-savvy: big targets, few choices, no passwords.
2. **Keep only the digital recipe.** Imports (photo, TikTok, web link) are converted to structured text and the source is discarded: no original photos, no saved TikTok links.
3. **AI proposes, humans confirm.** Imports always produce a draft that the user reviews before saving.
4. **Security lives in the database.** Access rules are enforced by Row Level Security (RLS), not scattered through app code.
5. **Boring, managed infrastructure.** One Next.js app plus Supabase. No custom backend servers.

---

## 2. Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | Next.js (App Router, TypeScript) | Server Components for fast reading, Server Actions for CRUD, Route Handlers for imports |
| Styling | Tailwind CSS | Fast iteration; custom "book" theme |
| Database | Supabase Postgres | Relational integrity, RLS, full-text search |
| Auth | Supabase Auth | Magic link and Google, no passwords |
| Files | Supabase Storage | Signed uploads, image transforms |
| AI | OpenAI (vision and text, structured outputs) | Photo-to-recipe and text-to-recipe, called server-side only |
| Validation | Zod | One schema shared by forms, AI output and API |
| Hosting | Vercel | Preview deployments per branch |
| Errors | Sentry | Catch import failures and client errors |

---

## 3. System overview

```
Browser (Next.js PWA)
  |-- Server Components: browse shelf, read book, read recipe
  |-- Client Components: editor, uploader, cooking mode, tag picker
  v
Next.js on Vercel
  |-- Server Actions : books, recipes, tags, favorites, invites
  |-- Route Handlers : /api/import/link, /api/import/photo, /api/share/[token]
  |        |
  |        |--> AI provider (server-side only)
  |        |--> Page fetcher (SSRF-guarded)
  v
Supabase
  |-- Postgres (RLS on every table)
  |-- Auth (magic link, Google)
  |-- Storage (private buckets, signed URLs)
```

Key decisions:

- No separate API server. Server Actions cover CRUD; Route Handlers cover long-running or public endpoints.
- The browser uploads files directly to Storage via signed upload URLs, so large media never passes through Vercel functions.
- AI keys and the Supabase service-role key exist only on the server.

---

## 4. Domain model

```
profiles 1---* book_members *---1 books 1---* recipes 1---* recipe_media
                                   |            |---* recipe_tags *---1 tags (per book)
                                   |            *---* favorites *---1 profiles
                                   |---* book_invites
profiles 1---* import_jobs
```

Core decisions:

- **A book does not store a list of recipes.** The link is `recipes.book_id`, ordered by `recipes.position`. An array inside the book cannot enforce that recipes exist, cannot be protected by RLS, and breaks under concurrent edits.
- **Membership is a table**, not a single `owner_id`, so sharing is built in from day one.
- **Favorites are per user.** A shared `is_pinned` flag would pin recipes for the whole family.
- **Tags belong to a book**, so family members share one vocabulary.
- **Media rules:** a recipe can have several photos and **at most one video**, enforced by the database.
- **Imports store nothing from the source.** Only the final recipe text is saved.
- **Ingredients and steps are structured JSON**, which enables cooking mode, scaling and shopping lists later.
- If you later want one recipe in several books, replace `recipes.book_id` with a `book_recipes` join table. Not needed for MVP.

---

## 5. Database schema (SQL)

```sql
-- Extensions
create extension if not exists pg_trgm;

-- Enums
create type book_role as enum ('owner', 'editor', 'viewer');
create type media_type as enum ('image', 'video');
create type import_kind as enum ('link', 'photo', 'tiktok');
create type job_status as enum ('queued', 'processing', 'needs_review', 'saved', 'failed');

-- Profiles (linked to auth.users)
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  display_name text,
  avatar_path text,
  locale text default 'en',
  created_at timestamptz default now()
);

-- Books
create table books (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id),
  title text not null,
  description text,
  cover_path text,
  share_token text unique,          -- null = public link disabled
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- Who can access a book
create table book_members (
  book_id uuid references books(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  role book_role not null default 'viewer',
  joined_at timestamptz default now(),
  primary key (book_id, user_id)
);

-- Invite links
create table book_invites (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  token text unique not null,
  role book_role not null default 'viewer',
  created_by uuid references profiles(id),
  expires_at timestamptz,
  max_uses int,
  uses int default 0,
  revoked boolean default false
);

-- Recipes
create table recipes (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  created_by uuid references profiles(id),
  title text not null,
  description text,
  servings int,
  prep_minutes int,
  cook_minutes int,
  difficulty text check (difficulty in ('easy', 'medium', 'hard')),
  ingredients jsonb not null default '[]',  -- [{qty, unit, name, note, group}]
  steps jsonb not null default '[]',        -- [{text, timer_seconds?}]
  notes text,                               -- family story, tips
  position int default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  search tsvector generated always as (
    to_tsvector('simple',
      coalesce(title, '') || ' ' || coalesce(description, '') || ' ' ||
      coalesce(ingredients::text, ''))
  ) stored
);
create index recipes_book_idx   on recipes(book_id, position);
create index recipes_search_idx on recipes using gin(search);
create index recipes_title_trgm on recipes using gin(title gin_trgm_ops);

-- Media: several photos, at most one video per recipe
create table recipe_media (
  id uuid primary key default gen_random_uuid(),
  recipe_id uuid not null references recipes(id) on delete cascade,
  type media_type not null,
  storage_path text not null,
  caption text,
  position int default 0,
  is_cover boolean default false
);
create index recipe_media_idx on recipe_media(recipe_id, position);

-- Enforce: only one video per recipe
create unique index one_video_per_recipe
  on recipe_media(recipe_id) where type = 'video';

-- Enforce: photo limit per recipe (example: 10)
create function limit_recipe_photos() returns trigger
language plpgsql as $$
begin
  if new.type = 'image' and
     (select count(*) from recipe_media
      where recipe_id = new.recipe_id and type = 'image') >= 10 then
    raise exception 'A recipe can have at most 10 photos';
  end if;
  return new;
end $$;
create trigger recipe_photo_limit before insert on recipe_media
  for each row execute function limit_recipe_photos();

-- Tags (per book)
create table tags (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  name text not null,
  unique (book_id, name)
);
create table recipe_tags (
  recipe_id uuid references recipes(id) on delete cascade,
  tag_id uuid references tags(id) on delete cascade,
  primary key (recipe_id, tag_id)
);

-- Favorites (per user)
create table favorites (
  user_id uuid references profiles(id) on delete cascade,
  recipe_id uuid references recipes(id) on delete cascade,
  created_at timestamptz default now(),
  primary key (user_id, recipe_id)
);

-- Import jobs (progress + recovery). Inputs are temporary.
create table import_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id),
  book_id uuid references books(id),
  kind import_kind not null,
  input_url text,               -- cleared when the job ends
  input_path text,              -- temp upload, deleted when the job ends
  status job_status default 'queued',
  draft jsonb,                  -- validated extraction awaiting review
  error text,
  created_at timestamptz default now(),
  expires_at timestamptz default now() + interval '24 hours'
);
-- A scheduled job deletes expired rows and any leftover temp files.
```

### Ingredient and step shapes

```json
// ingredients
[{ "qty": 2, "unit": "cup", "name": "flour", "note": "sifted", "group": "Dough" }]

// steps
[{ "text": "Mix the dry ingredients.", "timer_seconds": null },
 { "text": "Bake until golden.", "timer_seconds": 1800 }]
```

Keep `qty` numeric where possible (so scaling works) and allow `null` for entries like "a pinch".

### Triggers

- On `auth.users` insert: create a `profiles` row.
- On `books` insert: add the creator to `book_members` as `owner`.
- On update: maintain `updated_at`.

---

## 6. Row Level Security

Use `security definer` helper functions to avoid recursive policy checks.

```sql
create function is_book_member(b uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from book_members
                 where book_id = b and user_id = auth.uid());
$$;

create function can_edit_book(b uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from book_members
                 where book_id = b and user_id = auth.uid()
                   and role in ('owner', 'editor'));
$$;

create function is_book_owner(b uuid) returns boolean
language sql security definer stable set search_path = public as $$
  select exists (select 1 from book_members
                 where book_id = b and user_id = auth.uid() and role = 'owner');
$$;

alter table books enable row level security;
alter table book_members enable row level security;
alter table recipes enable row level security;
-- ...enable on every table

create policy "members read books" on books for select using (is_book_member(id));
create policy "owner edits books"  on books for update using (is_book_owner(id));
create policy "anyone creates"     on books for insert with check (owner_id = auth.uid());

create policy "members read recipes" on recipes for select using (is_book_member(book_id));
create policy "editors write recipes" on recipes for all
  using (can_edit_book(book_id)) with check (can_edit_book(book_id));

create policy "own favorites" on favorites for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());
```

Rules of thumb:

| Action | Who |
|---|---|
| Read book, recipes, media, tags | Any member |
| Create/edit/delete recipes, media, tags | Owner, editor |
| Rename/delete book, manage members and invites | Owner |
| Favorites | Only the user themself |
| Import jobs | Only the user who created them |

Test policies with an automated suite that signs in as each role (see section 14).

---

## 7. Sharing

Two mechanisms behind one big **"Share my book"** button.

### 7.1 Invite family (accounts)

1. Owner taps Share, chooses "Can edit" or "Can only view", and gets a link.
2. She sends it via WhatsApp or SMS.
3. The recipient opens the link, logs in with a magic link or Google, and is added to `book_members`.
4. Invites can expire, have use limits, and be revoked.

Accepting an invite runs in a server function (service role): validate token, check expiry and uses, insert membership, increment `uses`.

### 7.2 View-only link (no account)

- `books.share_token` is a long random string. Null means disabled.
- Route `/s/[token]` calls a `security definer` RPC `get_shared_book(token)` that returns the book, its recipes and media paths. Anonymous users get **no direct table access**.
- Media for public viewing is served through short-lived signed URLs generated on the server.
- The owner can regenerate or disable the token at any time.
- Add `noindex` headers and `robots` rules so shared books don't appear in search engines.

### 7.3 Member management screen

List members, change roles, remove people, and show pending invites. Owners cannot be removed; ownership transfer is a later feature.

---

## 8. Storage

| Bucket | Visibility | Content |
|---|---|---|
| `recipe-media` | private | recipe photos and short videos |
| `import-temp` | private | photo uploaded for import; deleted right after extraction |
| `book-covers` | private | cover art |
| `avatars` | private | profile pictures |

Conventions:

- Path: `{book_id}/{recipe_id}/{uuid}.{ext}`, so Storage policies can check membership from the first path segment.
- Storage policies mirror table RLS: members can read, editors can write.
- Upload flow: client asks the server for a signed upload URL, uploads directly, then saves the path in `recipe_media`.
- Display with signed URLs and Storage image transforms (thumbnails and responsive sizes).
- Images are resized client-side to about 2000px before upload.
- Media rules per recipe: several photos (suggested cap: 10) and **at most one video** (suggested cap: 100 MB, short clips). Enforced by a unique index and a trigger, plus UI checks.
- With one video per recipe, Storage is enough; revisit a video service only if usage grows.
- Import photos go to `import-temp` at `{user_id}/{job_id}.jpg` and are deleted as soon as extraction finishes (or when the job expires).

---

## 9. Authentication

- Magic link (email) and Google sign-in. No passwords.
- Session handled with Supabase SSR helpers (cookies), so Server Components can read the user.
- Middleware refreshes the session and redirects unauthenticated users, except for `/s/[token]` and the login page.
- First login creates the profile, then offers to create a first book.

---

## 10. Import pipeline

All imports follow one flow:

```
input -> import_job created -> extraction -> Zod validation -> draft saved
      -> user reviews/edits on the recipe form -> save recipe
      -> source (photo / link) deleted
```

AI never writes recipes directly to the database.

**Nothing from the source is kept.** Only the final structured recipe is saved: no original photo, no TikTok link, no raw caption or page text. The source exists only temporarily inside the import job and is cleared when the job ends.

### 10.1 Shared extraction schema

One Zod schema (title, description, servings, times, ingredients[], steps[], notes, confidence flags) is used for:

- the AI structured-output contract,
- validating results,
- the recipe form.

Ask the model to return `null` rather than guess, and to flag uncertain fields so the review screen can highlight them.

### 10.2 Photo import

1. Client resizes the photo and uploads it to `import-temp`.
2. `POST /api/import/photo` creates a job and sends the image to a vision model with the schema.
3. The draft opens in the review screen so the user can fix handwriting errors. Because the original is not kept, the review screen shows the photo **while the user is reviewing**, and it disappears after saving.
4. On save, the recipe is written (digital data only), then the temp photo and the job's input are deleted.
5. If the user cancels or the job expires, the temp photo is deleted anyway.

Note: the image is sent to the AI provider for processing. Use the provider's no-training/zero-retention options and mention this in the privacy policy.

### 10.3 Web link import

1. `POST /api/import/link` validates the URL (see SSRF notes below).
2. Fetch the page and look for **schema.org `Recipe` JSON-LD** first. Most recipe sites include it; it is fast, free and accurate.
3. If missing, extract the main text (Readability) and send it to the model with the schema.
4. Show the draft for review, save the recipe, then clear the URL and any fetched text from the job.

### 10.4 TikTok and video links

Recipe text is often absent from the page, so the approach is:

- the server fetches the caption and metadata (oEmbed) from the pasted link,
- the model structures that text into a recipe draft,
- the user reviews and saves; **the TikTok link and the video are not stored**. Only the converted text becomes the recipe.
- later upgrade: transcribe the audio for fuller recipes, still discarding the source afterwards.

Set expectations in the UI: "We found a caption. Please check the steps." If the caption has no recipe, tell the user and let them type the rest.

If the user wants a video on the recipe, they upload their own file; that is the recipe's one video (section 8).

### 10.5 Reliability and cost

- `import_jobs` lets the UI show progress and recover from timeouts or refreshes, and expires after 24 hours.
- Per-user daily import limits and rate limiting on import routes.
- Log token usage per job (numbers only, no content).
- Since sources aren't kept, a bad extraction can't be re-run later; the review screen is the safety net.

### 10.6 Security of URL fetching (SSRF)

Because the server fetches user-supplied URLs:

- allow only http/https,
- resolve DNS and block private, loopback and link-local IP ranges,
- limit redirects, response size and timeout,
- never forward cookies or internal headers.

---

## 11. Application layer

### 11.1 Server Actions (CRUD)

`createBook`, `updateBook`, `deleteBook`, `createRecipe`, `updateRecipe`, `deleteRecipe`, `reorderRecipes`, `addMedia`, `reorderMedia`, `createTag`, `setRecipeTags`, `toggleFavorite`, `createInvite`, `revokeInvite`, `changeMemberRole`, `removeMember`, `rotateShareToken`.

Every action: validate input with Zod, rely on RLS for authorization, return typed results, and call `revalidatePath`/`revalidateTag` for affected pages.

### 11.2 Route Handlers

| Route | Purpose |
|---|---|
| `POST /api/import/photo` | start photo import |
| `POST /api/import/link` | start link import |
| `GET /api/import/[jobId]` | poll job status |
| `POST /api/uploads/sign` | signed upload URLs |
| `GET /s/[token]` | public read-only book (page, not API) |
| `POST /api/invites/accept` | accept invite |

---

## 12. Frontend

### 12.1 Route map

```
app/
  (auth)/login/
  (app)/
    page.tsx                          -> redirect to /books
    books/                            -> the shelf (book covers)
    books/new/
    books/[bookId]/                   -> book contents, tag filter, search
    books/[bookId]/settings/          -> members, invites, share link
    books/[bookId]/recipes/new/       -> add hub (manual / link / photo)
    books/[bookId]/recipes/[id]/      -> recipe page
    books/[bookId]/recipes/[id]/edit/
    books/[bookId]/recipes/[id]/cook/ -> cooking mode
    favorites/                        -> favorites across all books
    search/                           -> search across all books
    import/[jobId]/                   -> review screen
  s/[token]/                          -> public read-only book
  invite/[token]/                     -> accept invite
```

### 12.2 The recipe page (the core screen)

Sections, in reading order:

1. Title, heart (favorite), tag chips, book breadcrumb.
2. Photo gallery with cover photo, and the recipe's single video if it has one.
3. Ingredients with check-off items and optional servings scaler.
4. Steps, numbered, with optional timers.
5. Family notes and story.
6. Sticky "Start cooking" button.

On desktop, ingredients sit in a sidebar; on phones they collapse into a sticky bar or bottom sheet.

### 12.3 Cooking mode

- Large type, one step at a time, big Next/Back buttons.
- Ingredients one tap away.
- Screen Wake Lock API to prevent sleep; show a small indicator that it's active.
- Optional timers from `timer_seconds`.
- Works offline for recipes already opened.

### 12.4 Favorites and tags

- Heart toggles `favorites` instantly (optimistic update).
- Favorites page shows all favorited recipes across books.
- Tags: chips on each recipe, a tag filter bar on the book page, and tag autocomplete when editing. Offer starter suggestions (dinner, dessert, holiday, vegetarian) without forcing them.
- Tag management (rename, merge, delete) lives in book settings.

### 12.5 Visual design ("Decorated Book")

- Warm parchment background (cream, stone text), accent color per book cover.
- Serif headings (for example Lora or Playfair Display) and a highly readable body font.
- Book shelf as a cover grid; recipe pages styled like pages: generous margins and white space.
- Minimum 16px body text, 44px touch targets, high contrast.
- Use Tailwind logical properties (`ms-`, `ps-`, `text-start`) from day one, so right-to-left languages and translations are easy later.

### 12.6 Grandma-test checklist

- Magic link or Google login, nothing else.
- One obvious primary button per screen.
- Plain wording ("Add a recipe", "Share my book"), no jargon.
- Undo instead of confirm-dialog overload; soft-delete recipes for 30 days.
- Autosave drafts in the editor.
- Camera-first "Add from photo" on mobile.
- Test with real non-technical users early.

### 12.7 State and forms

- Server Components for reading; client components only where interactive.
- React Hook Form + Zod resolver for the recipe editor.
- Optimistic updates for favorites, tags and reordering.

### 12.8 PWA

- Web app manifest and service worker (installable on phones).
- Cache app shell and previously viewed recipes for offline use in the kitchen.
- Offline editing is out of scope for MVP.

---

## 13. Search

- Postgres full-text search on title, description and ingredients using the `simple` configuration, which works for any language including those without stemmers.
- `pg_trgm` index on titles for typo-tolerant matching.
- Filters: book, tags, favorites, max total time, difficulty.
- Tag names are included in search through a join or a materialized view if needed.
- No external search service needed at this scale; revisit past tens of thousands of recipes.

---

## 14. Quality, security and operations

### Testing

- **RLS tests:** automated suite signing in as owner, editor, viewer and stranger, asserting every table and bucket policy.
- **Unit tests:** schema validation, ingredient scaling, JSON-LD parsing.
- **Import fixtures:** a set of real handwritten photos, URLs and TikTok captions to catch extraction regressions.
- **E2E (Playwright):** create book, add recipe, share, accept invite, cook mode on a mobile viewport.

### Security

- Service-role key only on the server, never in the client bundle.
- Zod validation on all inputs; rate limits on import and invite routes.
- SSRF protections (section 10.6).
- Signed URLs with short expiry for media; no public buckets.
- Security headers (CSP, `X-Content-Type-Options`, referrer policy).
- Account deletion and data export (also a privacy requirement).

### Observability

- Sentry for errors, including import failures.
- Log import job outcomes and AI token cost per user.
- Basic product analytics (privacy-respecting) to see where users drop off.

### Environments and delivery

- Environments: local (Supabase CLI), staging, production.
- All schema changes as migrations in git (`supabase/migrations`).
- CI: typecheck, lint, tests, then Vercel preview deploy per pull request.
- Automated database backups (Supabase) and a documented restore test.

---

## 15. Repository layout

```
/
  app/                    # routes (section 12.1)
  components/             # UI: book/, recipe/, import/, ui/
  lib/
    supabase/             # server, client, middleware helpers
    schemas/              # Zod schemas (recipe, import, invite)
    import/               # link, photo, tiktok, jsonld, ssrf-guard
    ai/                   # provider wrapper, prompts
    utils/                # scaling, units, time formatting
  actions/                # Server Actions grouped by domain
  supabase/
    migrations/
    seed.sql
    tests/                # RLS tests
  public/                 # manifest, icons
  tests/                  # unit + e2e
```

---

## 16. Roadmap

| Phase | Scope |
|---|---|
| **0. Foundations** | Project setup, Supabase schema, RLS, auth, CI |
| **1. MVP** | Books, recipes (manual form), media upload, book view, recipe page, cooking mode, tags, favorites |
| **2. Sharing** | Members and roles, invite links, view-only link, member management |
| **3. Imports** | Link import (JSON-LD first), photo import with review screen, import jobs |
| **4. Polish** | Search, PWA/offline, cover customization, soft-delete/undo |
| **5. Later** | TikTok audio transcription, shopping lists, ingredient scaling UI, print/PDF book export, recipe in multiple books, comments, ownership transfer |

Print or PDF export of a whole book is worth planning for: a physical copy for family is a natural fit for this product.

---

## 17. Open questions

1. Can relatives who join **edit** recipes, or only read? (Plan: owner chooses per invite.)
2. Should the same recipe be able to live in **more than one book**?
3. Which **languages** must the UI and recipe text support at launch (affects fonts, RTL, search)?
4. Is the **public view-only link** needed for MVP, or are invites enough?
5. Final limits: **photos per recipe** (suggested 10) and **video size/length** (suggested 100 MB, one video)?
6. Any plan for **monetization or limits** (AI imports per month)? This affects rate limiting design.
7. Should there be **comments or reactions** on recipes in shared books?
8. Should web-link imports keep a small **source credit** (site name only), or discard that too?
