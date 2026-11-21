# Pinch & Page: Execution Plan

Built so that Phase 0 runs first (one agent, sequential), then each later phase runs as parallel streams. Every stream owns its own folders, so agents working in separate git worktrees don't edit the same files.

## How to run this

1. Finish **Phase 0** on `main` and commit. It creates the shared contract everything else builds on.
2. For each stream in a phase, create a worktree and start one agent in it:
   ```bash
   git worktree add ../pp-auth   -b stream/auth
   git worktree add ../pp-books  -b stream/books
   # ...one per stream
   ```
3. Give each agent only its own task cards (below). Rules for every agent:
   - Edit only the folders listed under **Owns**. Need a change elsewhere? Stop and note it instead.
   - Use the types and function signatures from Phase 0 exactly. Never rename them.
   - Finish with the **Done when** checks passing, then commit.
4. Merge streams one at a time in the listed order, resolve conflicts, run the app, then start the next phase.

Tip for small local models: give an agent one task card at a time, not the whole file.

---

## Target folder layout (created in Phase 0)

```
pinch-and-page/
  app/                    # Expo Router screens (each stream owns a subfolder)
    (auth)/               # Stream A
    (tabs)/books/         # Stream B
    recipe/               # Stream C
    cook/                 # Stream E
    import/               # Phase 2
  src/
    shared/               # Phase 0 only: types, schemas, constants (read-only afterwards)
    lib/supabase.ts       # Phase 0 only
    theme/                # Phase 0 only
    features/
      auth/               # Stream A
      books/              # Stream B
      recipes/            # Stream C
      media/              # Stream D
      cooking/            # Stream E
      import/             # Phase 2
  supabase/
    migrations/           # Phase 0
    functions/            # Phase 2 (one folder per function)
```

---

## Phase 0: Foundation (sequential, do first)

### T0.1 Project setup
- **Do:** Create an Expo project with TypeScript and Expo Router. Add NativeWind, `@supabase/supabase-js`, `zod`, `@tanstack/react-query`, `expo-secure-store`. Create the folder layout above with empty placeholder files.
- **Done when:** `npx expo start` runs and shows a blank home screen on iOS simulator and Android emulator; a Tailwind class (e.g. `bg-amber-50`) visibly applies.

### T0.2 Supabase schema and security
- **Do:** Create a Supabase project. Write migrations for `profiles`, `books`, `recipes` using the data model in `RECIPE_APP_CONTEXT.md`. Turn on Row Level Security with policies so a user can only read and write rows where `owner_id = auth.uid()` (recipes check ownership through their book). Create Storage buckets `covers` and `recipe-media` with matching per-user policies and a file size limit.
- **Owns:** `supabase/migrations/`
- **Done when:** Two test users cannot see each other's books or recipes (verify with two accounts); media upload is rejected for another user's folder.

### T0.3 Shared contract (most important task)
- **Do:** In `src/shared/` define zod schemas and inferred TypeScript types for `Book`, `Recipe`, `Ingredient`, `Profile`, and `RecipeDraft` (the shape every import source returns). In `src/lib/supabase.ts` create the Supabase client using secure storage for the session. Write the **function signatures** (stubs that throw "not implemented") that streams will fill in:
  - `uploadMedia(uri: string, kind: 'image' | 'video', folder: string): Promise<string>` (returns public URL)
  - `listBooks()`, `createBook()`, `updateBook()`, `deleteBook()`
  - `listRecipes(bookId)`, `getRecipe(id)`, `createRecipe()`, `updateRecipe()`, `deleteRecipe()`
- **Owns:** `src/shared/`, `src/lib/`
- **Done when:** Project type-checks (`npx tsc --noEmit`) and all stubs are importable.

### T0.4 Theme and base components
- **Do:** Define the "Decorated Book" look in `src/theme/`: color tokens (warm paper, ink, accent), a serif heading font plus readable body font, spacing scale, minimum tap target of 44pt. Build `Screen`, `Text`, `Button`, `Card`, `TextField` components.
- **Owns:** `src/theme/`, `src/components/`
- **Done when:** A demo screen renders all components; text scales with system font size.

**Commit and merge Phase 0 before starting Phase 1.**

---

## Phase 1: MVP (5 parallel streams)

### Stream A: Auth
- **Owns:** `app/(auth)/`, `src/features/auth/`
- **Tasks:**
  1. Email sign-up / sign-in / sign-out screens, session restored on app launch.
  2. Sign in with Apple and Google (Apple is required on iOS if Google is offered).
  3. Route guard: signed-out users see auth screens, signed-in users see tabs. Create `profiles` row on first sign-in.
- **Done when:** Can sign up, close the app, reopen still signed in, and sign out. Works on both platforms.

### Stream B: Books
- **Owns:** `app/(tabs)/books/`, `src/features/books/`
- **Depends on:** Phase 0 only (use stub data until Stream A is merged).
- **Tasks:**
  1. Implement `listBooks/createBook/updateBook/deleteBook` against Supabase.
  2. "Shelf" screen: grid of book covers, empty state with a friendly call to action.
  3. Create/edit book form (title, description, cover image through `uploadMedia`).
  4. Delete with a clear confirmation dialog.
- **Done when:** Full create, edit, delete loop works and survives app restart.

### Stream C: Recipes
- **Owns:** `app/recipe/`, `src/features/recipes/`
- **Depends on:** Phase 0 only.
- **Tasks:**
  1. Implement recipe CRUD functions.
  2. Book detail screen listing its recipes.
  3. Recipe form: title, dynamic ingredient list (add/remove rows), instructions, prep time, difficulty. Validate with the shared zod schema.
  4. Recipe detail screen (read view) with a "Start cooking" button that navigates to `cook/[id]` (screen built by Stream E).
- **Done when:** Can create, view, edit, and delete a recipe inside a book; invalid input shows readable errors.

### Stream D: Media
- **Owns:** `src/features/media/`
- **Depends on:** Phase 0 only.
- **Tasks:**
  1. Implement `uploadMedia`: compress images before upload, enforce video size/length limit, unique file paths under the user's id.
  2. `MediaPicker` component: choose from library or take with camera; permission prompts with plain-language explanations.
  3. `MediaGallery` component: swipeable images, tap-to-play video, lazy loading.
  4. Export `MediaPicker` and `MediaGallery` for Streams B and C to use.
- **Done when:** Can pick or capture an image and a video, see upload progress, and view both in the gallery. Oversized files are rejected with a clear message.

### Stream E: Cooking Mode and offline
- **Owns:** `app/cook/`, `src/features/cooking/`
- **Depends on:** Phase 0 only (use a hard-coded sample recipe until Stream C is merged).
- **Tasks:**
  1. Cooking Mode screen: large text, step-by-step with big Next/Back buttons, ingredient checklist, screen stays awake (`expo-keep-awake`).
  2. Offline cache: persist React Query data so previously opened recipes load without network; show a small "offline" indicator.
  3. Respect system text size settings.
- **Done when:** In airplane mode, a recipe opened earlier can still be read and cooked through.

### Phase 1 merge order
`T0 → A → B → D → C → E`, then integrate: wire `MediaPicker` into book and recipe forms, wire the "Start cooking" button, replace stub data with real data.

### Phase 1 integration checklist (one agent or you)
- [ ] Full flow on a real phone: sign up, create book, add recipe with photo, cook it, kill app, reopen.
- [ ] Test with a second account to confirm data isolation.
- [ ] Run the Grandma test: someone non-technical completes "add a recipe" unaided.
- [ ] Fix top issues, then ship a TestFlight / Play internal build (T3.2).

---

## Phase 2: Import and enhancements (5 parallel streams)

### Stream F: Link import (Edge Function)
- **Owns:** `supabase/functions/import-link/`
- **Tasks:** Accept a URL; fetch the page; extract structured recipe data (look for schema.org `Recipe` JSON-LD first, fall back to AI extraction); return a `RecipeDraft`. Handle TikTok links (caption and description text). Require auth, rate-limit per user, never expose the AI key.
- **Done when:** 5 different recipe websites and 2 TikTok links return a valid `RecipeDraft`; failures return a friendly error.

### Stream G: Photo import (Edge Function)
- **Owns:** `supabase/functions/import-photo/`
- **Tasks:** Accept an uploaded image path; call the Vision API; return a `RecipeDraft` with a per-field confidence hint for messy handwriting. Support multi-page (several photos into one draft). Delete the temporary upload afterwards.
- **Done when:** Handwritten and printed test cards produce usable drafts; rate limit and file size limit enforced.

### Stream H: Import UI and review screen
- **Owns:** `app/import/`, `src/features/import/`
- **Depends on:** `RecipeDraft` type (Phase 0); mock functions until F and G merge.
- **Tasks:**
  1. "Add recipe" chooser: Manual, From link, From photo.
  2. Photo flow: camera or library, loading state, then review.
  3. Link flow: paste field with clipboard detection.
  4. **Review screen:** editable draft pre-filled from the import, with a book picker and Save. The user always confirms before anything is saved.
- **Done when:** Both flows reach the review screen with mock data, and Save creates a real recipe.

### Stream I: Share-to-app
- **Owns:** `src/features/share/`, native config in `app.config.ts` (share-extension section only)
- **Tasks:** Receive a link shared from TikTok/Safari/Chrome via the system share sheet (iOS share extension and Android intent filter through a share-intent library and config plugin), then open the link-import flow with the URL prefilled.
- **Note:** This needs a development build (not Expo Go).
- **Done when:** Sharing a TikTok link from the TikTok app opens Pinch & Page on the review flow, on both platforms.

### Stream J: Favorites and search
- **Owns:** `src/features/favorites/`, `app/(tabs)/favorites/`
- **Tasks:** Pin/unpin toggle on recipes (updates `is_favorite`), a Favorites tab, and a search bar across titles and ingredients.
- **Done when:** Favorited recipes appear in the tab instantly; search returns correct results.

### Phase 2 merge order
`F → G → H → J → I`, then replace H's mocks with the real functions.

---

## Phase 3: Polish and release (mostly sequential)

### T3.1 Accessibility and quality
- Test with VoiceOver and TalkBack, largest system font, and high contrast. Add labels to all buttons and images.
- Add error boundaries, empty states, loading skeletons, and friendly network-error messages.
- Add basic tests for the shared schemas and import mapping logic.

### T3.2 Release setup
- Configure app name, icon, splash, bundle IDs, and permission text strings.
- Set up EAS Build; create preview builds; distribute with TestFlight and Play internal testing.
- Write a privacy policy that covers photos sent to an AI service; fill in the App Store privacy "nutrition label" and the Play Data Safety form.
- Add crash reporting and basic usage limits/monitoring for AI cost.

### T3.3 Launch
- Store listings (screenshots, description), submit for review, fix any rejection notes.

---

## Dependency overview

```
Phase 0 (T0.1 → T0.2, T0.3 → T0.4)
        │
        ├── A Auth ──────┐
        ├── B Books ─────┤
        ├── C Recipes ───┼──► Phase 1 integration ──► TestFlight / Play internal
        ├── D Media ─────┤
        └── E Cooking ───┘
                              │
                              ├── F Link import ─┐
                              ├── G Photo import ─┤
                              ├── H Import UI ────┼──► Phase 2 integration
                              ├── I Share-to-app ─┤
                              └── J Favorites ────┘
                                                      │
                                                      └──► Phase 3 polish → release
```

## Suggested agent assignment

| Slot (Zellij pane) | Phase 1 | Phase 2 |
|---|---|---|
| 1 | A Auth | F Link import |
| 2 | B Books | G Photo import |
| 3 | C Recipes | H Import UI |
| 4 | D Media | I Share-to-app |
| 5 | E Cooking | J Favorites |

Phase 0 and the integration steps are the hardest to get right, so do them yourself or with the strongest model you have available. Small local models work best on the narrow stream tasks above.
