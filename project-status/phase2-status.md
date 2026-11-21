# Phase 2 status: Import and enhancements (2026-11-19)

All five Phase 2 streams are built. The backend is live on the Supabase project `ducjoeexdqdqjgnkhvqs`.
Three acceptance checks can't be finished until the items under "Waiting on you" are done.

## Verified

| Check | Result |
|---|---|
| Typecheck and lint | clean (container and Mac) |
| Unit tests | 82 passing (was 45): recipe parser 27, import helpers 7, local search 4, plus the Phase 1 tests |
| End-to-end web walk-through | 25/25 steps (was 21): link import, a page with no recipe → "type it in", photo import (upload → read → cleanup), search |
| Bundles | iOS, Android and Web export |
| Native projects | `expo prebuild` generates the iOS share extension and the Android SEND / SEND_MULTIPLE intent filters |
| Edge Functions | `import-link` v2 and `import-photo` v1 deployed (JWT required). Calls without a valid user return a 401 JSON message |
| Database | migration `phase2_imports_search` applied: `import_requests` rate-limit table, private `import-temp` bucket (10 MB), `search_recipes(q)` (security invoker, signed-in users only) |

## What was built

### Stream F: Link import (`supabase/functions/import-link/`)
- POST `{ url }`. Requires sign-in. Limit: 20 imports per hour and 100 per day per user.
- Order of attempts: TikTok links → caption from oEmbed → AI. Other sites → schema.org Recipe JSON-LD (no AI needed). If there is no JSON-LD → AI reads the page text.
- SSRF guard: only public http(s) URLs, every redirect is re-checked (at most 5), 12 s timeout, 3 MB cap.
- Pure parsing code lives in `supabase/functions/_shared/recipe-parse.ts` and is unit-tested by Jest.

### Stream G: Photo import (`supabase/functions/import-photo/`)
- POST `{ paths }`: 1–5 photos at `import-temp/<user-id>/…`, read in order as the pages of one recipe.
- The AI (Gemini by default, see below) returns strict JSON with a confidence level for each field (title, ingredients, steps, time).
- Limits: 10 per hour and 40 per day per user, 10 MB per photo, JPEG/PNG/WebP/HEIC only.
- The uploaded photos are always deleted, whether reading worked or not.

### AI provider (`supabase/functions/_shared/ai.ts`)
- **Gemini** is used when the `GEMINI_API_KEY` secret is set; it has a free tier. Models are tried in order — `gemini-3.8-flash`, then `gemini-3.5-flash-lite`, then `gemini-3.6-flash` — moving on when one is busy (503/429), unavailable or slower than 45 s (whole import capped at ~115 s). `GEMINI_MODEL` can hold your own comma-separated list.
- Verified live on 2026-11-19: the key works and `gemini-3.5-flash-lite` returned a correct recipe; at that moment Google was rejecting most free-tier Flash traffic with "high demand", which is what the fallback is for.
- **OpenAI** is the fallback when only `OPENAI_API_KEY` is set (`OPENAI_MODEL` to override).
- The prompt and output schema are shared (`ai-common.ts`). `_shared/ai_test.ts` checks both providers against fake APIs: `deno run --allow-env supabase/functions/_shared/ai_test.ts`.
- Note: Google may use requests on the Gemini free tier to improve its products; the paid tier does not.

### Stream H: Import UI and review (`src/app/import/`, `src/features/import/`)
- **Chooser** (`/import`): From a link, From photos, or Type it in. It opens from the Library's "+ Add Recipe" card and from a cookbook's "+ Add Recipe" (that cookbook is preselected).
- **Link screen**: a paste field plus a "Paste copied link" button on phones. The button only checks that something is on the clipboard; the clipboard is read when the person taps it. Friendly errors, with "Type it in instead" when a page has no recipe.
- **Photo screen**: take photos or choose several, reorder or remove pages, upload progress, then a "reading" state.
- **Review screen**: the recipe editor, prefilled from the import. It has a cookbook picker (or "Create cookbook" if there are none), a note on how the recipe was read and where it came from, and yellow "please check" notes on low- or medium-confidence fields. Nothing is saved until the person taps **Save to Cookbook**. Leaving asks before throwing the draft away.
- `RecipeFormModal` is now a reusable `RecipeEditor` (modal or full screen), so editing an existing recipe still uses the same form.
- The shared `RecipeDraftSchema` gained optional `sourceType`, `sourceUrl`, `imageUrl` and `confidence`. All four are optional, so nothing that already existed changed.

### Stream I: Share-to-app
- `expo-share-intent` 9.0.0 with its config plugin (`app.json`). iOS: a share extension for one link, text, or up to 5 images. Android: SEND for text and images, SEND_MULTIPLE for images.
- `ShareIntentHandler` waits until someone is signed in, then opens the link import (it starts reading the shared link straight away) or the photo import with the shared pages.
- `src/app/+native-intent.tsx` sends the share extension's `dataUrl=` deep link to the library so it never shows "not found".

### Stream J: Favorites and search
- Favorites were already done in Phase 1.
- New **Search** tab: debounced search over titles and ingredients through `search_recipes`. Each result shows its cookbook and the matching ingredient ("Uses: 200 g cream cheese").
- Offline, search falls back to the recipes already saved on the device; the matching ignores accents and capital letters.

## Other fixes made along the way
- The Android prebuild failed because `app.json` pointed at adaptive-icon files that were never added (`android-icon-*.png`) and at an iOS `expo.icon` that is also missing. Both now use `assets/images/icon.png`, which is still Expo's template icon. A real app icon is a Phase 3 item.
- Expo's prebuild turns the "&" in the app name into `PinchampPage` in `ios/Podfile.properties.json`. Fixed to `PinchPage` again; check this after every `expo prebuild`.
- ESLint now skips `supabase/functions/` (Deno code, checked with `deno check`).

## Waiting on you
1. **Add the Gemini key** (free; needed for TikTok, photo import, and websites without recipe markup): create a key at aistudio.google.com → Get API key, then Supabase Dashboard → Edge Functions → Secrets → Name `GEMINI_API_KEY`, Value = the key. Until a key is added, websites with schema.org recipe data still import; everything else shows a friendly "type it in instead" message.
2. Then run the acceptance checks for Streams F and G: 5 recipe websites, 2 TikTok links, and one handwritten and one printed card.
3. **Stream I on devices** needs a development build (not Expo Go). On iOS, the share extension uses the App Group `group.com.nofar3471.pinchandpage`. Xcode's automatic signing must be able to create it, which needs an Apple Developer team; that applies to real devices, not the simulator. Pods need installing once Xcode is upgraded: `cd ios && pod install`, or simply `npx expo run:ios`.
4. Still open from Phase 1: run `supabase/tests/rls_isolation.sql`, and do the macOS → Xcode 27.2 upgrade.
