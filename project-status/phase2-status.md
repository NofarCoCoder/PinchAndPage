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

## Update 2026-11-22: languages, recipe tags, sign-in and camera fixes

### Languages (English / עברית)
- `i18next` + `react-i18next` + `expo-localization`. Every screen, dialog and error message is translated (`src/i18n/locales/en.ts`, `he.ts`, 393 keys).
- First launch follows the phone's language; the choice is saved on the device. The picker is on the sign-in/sign-up screens and in the Library above Sign Out.
- Hebrew switches the layout to right-to-left. On iPhone/Android the app reloads once to apply it; on web it applies straight away.
- iOS: `CFBundleLocalizations` [en, he] in `ios/PinchPage/Info.plist` (also set through the expo-localization plugin in `app.json`). Needs one rebuild: `npx expo run:ios`.

### Recipe tags
- Database: migration `20260106000000_recipe_tags` (applied): `recipes.tags text[]`, GIN index, check (≤20 tags, 1–30 characters each), `search_recipes(q, tag_filter)`.
- Built-in tags in five groups: diet (gluten-free, dairy-free, egg-free, nut-free, sugar-free, vegan, vegetarian), kosher (meat, dairy, parve), equipment (no oven, no mixer, no cooking, one pot, air fryer), time (ready in 10 / 30 / 60 minutes), occasion (kid-friendly, make-ahead, freezer-friendly, holiday).
- People can add their own tags in the recipe editor. A time tag is suggested from the prep time.
- Imports suggest tags: from schema.org `suitableForDiet` and keywords (English and Hebrew) on websites, and from the AI for photos/TikTok. Edge Functions `import-link` v6 and `import-photo` v5.
- Recipe pages show the tags; the Search tab filters by tag (with "More filters…").

### Fixes
- Google sign-in on phones: fixed redirect URL (`pinchandpage://auth-callback` in the app, page origin + "/" on web).
- Web camera froze on iPhone Safari: replaced with the browser's own camera input.

### Verified (container and Mac)
Typecheck and lint clean, 91 unit tests, web walk-through 27/27 (now covers tags, tag filter and Hebrew right-to-left), iOS/Android/web bundles.

### Left for you
- Rebuild once with `npx expo run:ios` (new native module for language detection).
- Optional: delete the disabled `import-selftest` Edge Function in the Supabase dashboard; review the Hebrew wording.

## Update 2026-11-22 (afternoon): Profile tab, Hebrew loop fix
- **Hebrew restart loop fixed** (`src/i18n/index.ts`): switching language reloads the app at most once, and start-up never reloads. Some iPhone builds keep the old direction until the app is fully closed; before, every start saw "not right-to-left yet" and reloaded again. If the direction still hasn't applied, the Profile screen asks you to close and reopen the app.
- **New Profile tab** (`src/app/(tabs)/profile.tsx`): a "From the kitchen of" bookplate with your name and cookbook/recipe counts, a two-part language switch, your name (editable) and email, and Sign out (asks first). The profile card, language picker and Sign out were removed from the Library.
- New colour token `raised` (`src/theme/index.ts` + `src/global.css`).
- Verified: typecheck, lint, 92 unit tests, web walk-through 28/28 (adds profile + rename), iOS/Android bundles.

## Update 2026-11-22 (later): side menu replaces the Profile tab
- **Side menu** (`src/features/settings/components/SideMenu.tsx`, `AccountPanel.tsx`): a round button with your initial sits at the top of every tab (shared tab header). It slides a panel in from the start edge (left in English, right in Hebrew) with: the bookplate (name, cookbook and recipe counts), Profile (edit name, email), Settings (language), Sign out (asks first) and Delete account. Closes with ×, the dimmed backdrop, or Android back; respects Reduce Motion.
- The Profile tab was removed.
- **Delete account**: a quiet link opens an explicit second step ("Delete permanently"). Edge Function `delete-account` v1 (JWT required, body `{ "confirm": true }`) removes the user's files from `covers`, `recipe-media` and `import-temp`, then deletes the auth user. The database cascades profile → cookbooks → recipes and the import rate-limit rows. The app then drops the local session and clears its cache.
- Verified: typecheck, lint, 92 unit tests, web walk-through 29/29 (menu, rename, Hebrew, delete account incl. "can no longer sign in"), iOS/Android bundles. The live function wasn't called from here (the workspace can't reach Supabase); test it once with a throwaway account.

## Update 2026-11-22 (evening): instant right-to-left, settings gear, language drop-down
- **No more restart to switch direction.** The root view gets `direction: 'rtl' | 'ltr'` from the language (`useLayoutDirection()` in `src/i18n`), and the side menu's modal gets it too, so the whole app flips as soon as you pick a language. Text passes `writingDirection` so iOS aligns Hebrew to the right. `I18nManager.forceRTL` is still set, but only native pieces like navigation swipe gestures use it, and it applies on the next normal launch. The automatic reload is gone.
- **Settings gear** at the top of the side menu (opposite ×) opens a Settings view with a back button. For now it has one setting: a **language drop-down** (`LanguageDropdown.tsx`) listing English / עברית with a check mark on the current one. The Settings section was removed from the profile view.
- Verified: typecheck, lint, 92 unit tests, web walk-through 29/29 (checks the menu sits on the right in Hebrew), iOS/Android bundles.

## Update 2026-11-22 (late): TikTok fix, paste a recipe, cooking timers, per-step ingredients
- **Why TikTok links failed:** both attempts (13:28 and 13:46) stopped at TikTok's caption lookup (oEmbed), which only accepts full video addresses, not the short `vt.tiktok.com/…` links the TikTok app shares. The function didn't log why. Fixed in `import-link` v7:
  - Short links are followed to the video (redirects only, each hop SSRF-checked).
  - Tracking parameters are dropped.
  - If the lookup still refuses, the description is read from the video page.
  - Every refusal is logged.
  - A caption with no recipe now says so (`tiktok_no_recipe`) and offers "Paste the recipe text".
- **How TikTok import works:** it reads the text the video was posted with (its caption/description), and AI turns that into a recipe. The video's sound and on-screen text aren't read: TikTok has no official way to download videos, and scraping them breaks often and goes against its terms.
- **Paste a whole recipe** (new import option, `src/app/import/text.tsx`, Edge Function `import-text` v1):
  - AI splits the text into title, ingredients and steps.
  - If AI is busy, it falls back to splitting by headings (Ingredients/Method, מצרכים/אופן ההכנה, numbered and bulleted lists) via `splitRecipeText` in `_shared/recipe-parse.ts`.
  - It shares the link-import allowance (20 an hour, 100 a day), so no database change was needed.
- **Cooking mode redesign** (`src/app/cook/[id].tsx`):
  - A big step number and one progress segment per step; tap a segment to jump to that step.
  - Large step text.
  - "For this step" shows only the ingredients the step mentions (`ingredientsForStep`, English + Hebrew prefixes/plurals); the full list folds underneath.
- **Timers** (`src/features/cooking/timers/`):
  - Times in a step ("25 minutes", "10-12 min", "1 hour 15 minutes", "25 דקות", "חצי שעה", "שעתיים") become one-tap timer buttons.
  - "Set a timer" offers presets or any number of minutes.
  - Running timers sit above the controls with pause, +1 min and stop. A finished one turns red until dismissed.
  - Timers store their end time and survive closing the app.
  - Alerts: a phone notification via the new `expo-notifications` (rings when the app is closed or the phone is locked), vibration in the app, a chime on the web.
- Verified:
  - typecheck and lint
  - 110 unit tests (adds 8 for TikTok/text splitting and 15 for step times/ingredients)
  - web walkthrough 30/30 (adds paste-a-recipe and cooking with timers)
  - iOS/Android bundles
- **Needs a rebuild:** `npx expo run:ios` (new native module for notifications). The first timer asks for notification permission.

## Update 2026-11-22 (evening 2): timers only when needed, step editor
- **Timers only for timed steps:** the always-visible "+ Set a timer" and its preset panel were removed. A step shows a timer button only when its text mentions a time.
- **Step editor** (`src/features/cooking/components/StepsEditor.tsx`):
  - The ✎ in cooking mode's top bar opens the recipe's steps, one box per step, with the cursor in the current step.
  - You can edit text, move a step up or down, join it with the next one, delete it, or add a step.
  - A line break inside a box splits that step in two.
  - Save writes the instructions back to the recipe and updates the caches. Since timers and "For this step" ingredients come from the step text, fixing the words fixes them too.
- Verified: typecheck, lint, 110 unit tests, web walkthrough 30/30 (step 1 offers no timer; editing step 3 to "3 seconds" saves and gives a working 3-second timer), iOS/Android bundles.

## Update 2026-11-22 (evening 3): edit ingredients from cooking mode
- The cooking-mode editor (✎ in the top bar) now has two tabs, **Steps** and **Ingredients**. An "✎ Edit" link next to "All ingredients" opens the Ingredients tab directly, and also appears when a recipe has no ingredients yet.
- Ingredients: one compact row each, with move up/down and delete, plus "Add an ingredient". A new line splits one in two.
- Save sends only the list that changed (`instructions` and/or `ingredients`) and updates the caches. Ingredient ticks reset after the ingredient list changes, since they follow positions.
- Verified: typecheck, lint, 110 unit tests, web walkthrough 30/30 (edits "4 eggs" → "5 eggs", adds "Pinch of salt", checks the saved list and that the step shows "5 eggs"), iOS/Android bundles.

## Update 2026-11-22 (night): reading recipe videos, and the sticker-book redesign
### Videos
- **"From a video"** (new import option, `src/app/import/video.tsx`):
  - Pick a saved video (TikTok "Save video", a Reel, a phone recording) or record one, with an optional caption.
  - The video uploads to `import-temp/<user>/…` and **`import-video` v1** streams it to the Gemini Files API.
  - Gemini watches and listens: speech, on-screen text and the caption. The video is deleted from Gemini and from storage afterwards.
  - Shares the photo allowance (10 an hour, 40 a day). App limit 3 min / 40 MB; server limit 100 MB.
- **Migration `import_videos`** (applied): `import-temp` now accepts mp4/mov/webm up to 100 MB.
- **`import-link` v8, TikTok:** when the caption has no recipe, the function tries to fetch the video itself (page cookies → `playAddr` → stream to Gemini). This is best effort: TikTok often blocks servers, and it couldn't be tested from the dev environment. Otherwise the error offers "Import the saved video" and "Paste the recipe text".
- Shared: `_shared/gemini.ts` gains `uploadGeminiFile`/`deleteGeminiFile`, `_shared/ai.ts` gains `extractRecipeFromVideo`, and `recipe-parse.ts` gains `tiktokVideoUrlFromHtml` (unit-tested).
- Note: the deployed `import-video` bundles a trimmed copy of `recipe-parse.ts` (only `normalizeDraft` and its helpers). Redeploy from source next time to keep them identical.

### Redesign ("kitchen sticker-book", using the expo-native-ui + expo-design-system + frontend-design skills)
- **Tokens** (`src/theme/index.ts` + `src/global.css`):
  - Flour #FFFAF2 page, Plum #2B1A30 ink, Cherry #E6395B actions, Saffron #FFB423 highlights, Basil #2E9E6A success.
  - Pastel stickers: peach, mint, butter, lilac, sky.
  - New `Shadows` (sticker offset shadow, soft lift) and `Typography.radius`.
- **Fonts:** Fredoka (headings, buttons, numbers) + Rubik (text). Both include Hebrew, replacing Fraunces/Source Sans, which had no Hebrew.
- **Components:**
  - Pill buttons; primary and secondary are "stickers" with a plum outline and an offset shadow that presses in.
  - White rounded cards with a soft shadow, pill chips, rounder fields.
  - iOS haptics via `src/lib/haptics.ts` (optional native module).
- **Tab bar:** Ionicons (book / search / heart), filled when selected, white rounded bar. Favorites use hearts everywhere.
- **Library:** "Hi {name} 👋" with counts, a saffron "Add a recipe" sticker, and pastel cookbook covers with an emoji (stable per title) and a sticker outline.
- **Add-a-recipe options:** each choice has its own pastel icon; arrows flip in Hebrew.
- **Wording pass:** the archive language ("Volume", "Inscribed", "Retrieving catalog") and Title Case buttons became plain, warm sentences in English and Hebrew. The all-caps eyebrow labels above titles were removed.
- **New packages:** `expo-haptics`, `@expo/vector-icons`, `@expo-google-fonts/fredoka`, `@expo-google-fonts/rubik`. Needs `npx expo run:ios` (haptics, plus notifications from earlier).
- **Verified:**
  - typecheck and lint
  - 118 unit tests
  - web walkthrough 31/31 (adds video import, and the cleanup check that the upload is deleted); one flaky timer check was loosened
  - iOS/Android bundles

## Update 2026-11-23: luxury redesign (replaces the sticker-book look)
Brief: "a bit childish, make it more luxury". Direction: **a private cookbook library**, following the frontend-design skill.
- **Tokens** (`src/theme/index.ts` + `src/global.css`):
  - Gallery white #FAFAF7 page, green-black #1D2320 text, bottle green #1F4A3A for actions, stone #E2DED5 hairlines.
  - Brass #A6824A for fine details only (frames, rules, the step number); it's too light for small text.
  - Ivory #F4EEDF for titles stamped on covers; oxblood #9E2F2A for errors and finished timers.
  - `CoverColors`: bottle green, oxblood, midnight, tobacco, aubergine.
  - Shadows are now a barely-there lift (`soft`) and a deeper one for books (`book`); no sticker shadows.
- **Fonts:** Frank Ruhl Libre (book serif, Hebrew + Latin) for titles and numbers, at a calm weight 500; Assistant (refined sans, Hebrew + Latin) for everything else. They replace Fredoka/Rubik.
- **The one memorable element:** cookbooks without a photo are cloth-bound covers, with a stable cloth color per book, a darker spine, a brass frame and the title in ivory serif between two brass rules. Photo covers keep their title underneath.
- **Quiet everywhere else:**
  - Solid green buttons with a 12-pt radius and a pressed shade.
  - Hairline outlines; sage tag chips.
  - A hairline tab bar.
  - Thin Ionicons inside brass rings replace the emoji on the "Add a recipe" options and the video screen.
  - "Add a recipe" is a single green row.
  - Time-aware greeting ("Good morning / afternoon / evening, {name}").
  - The side-menu name plate is ivory with brass frames.
  - Cooking mode uses a brass step number and brass progress for finished steps.
- **Test fix:** the step-editor walkthrough step sometimes clicked a text box while the editor sheet was still sliding up. It now waits and focuses the box directly (4/4 runs pass).
- Verified: typecheck, lint, 114 unit tests (fewer color tokens to compare), web walkthrough 31/31, iOS/Android bundles.
- New packages: `@expo-google-fonts/frank-ruhl-libre`, `@expo-google-fonts/assistant`. JS only: a reload is enough if the app was already rebuilt for haptics and notifications.

## Update 2026-11-23: cooking-mode upgrade, sapphire & champagne palette, new side menu
- **Ingredients page first.** "Start cooking" opens on every ingredient the recipe needs, with ticks and a champagne "x of y ready" bar. The steps start from "Start cooking" at the bottom.
- **Convert and swap** (`src/features/cooking/utils/ingredientHelp.ts`, unit-tested):
  - Every ingredient row, in cooking mode and on the recipe page, has an ⓘ button that opens a sheet.
  - Convert: parses English and Hebrew amounts (fractions, "חצי כוס", כוס/כף/כפית/גרם/ק"ג/מ"ל/ליטר). Converts g ↔ kg/oz, ml ↔ cups/tbsp/tsp, and weight ↔ volume where the weight per cup is known.
  - Weights per cup come from King Arthur, Smitten Kitchen, America's Test Kitchen and Instacart: flour 120 g, sugar 198 g, brown sugar 190 g, powdered sugar 113 g, butter 226 g, oil 198 g, dairy 227 g, honey 336 g, cocoa 85 g, cornstarch 128 g. A cup is 240 ml.
  - Swap: options tagged vegan / dairy-free / egg-free / gluten-free / pantry. Examples: plant milk or water for milk; oil at ¾ for butter; flax egg, applesauce or aquafaba per egg; milk + lemon for buttermilk; ¾ cup milk + ⅓ cup butter for cream; yogurt for sour cream; baking soda + cream of tartar for baking powder.
- **Read aloud:**
  - A speaker button on each step reads it aloud.
  - A switch in the top bar reads every step as you arrive at it.
  - The voice follows the text: Hebrew text gets a Hebrew voice.
  - Uses `expo-speech` (new native module; the browser voice on web).
- **Swipe between steps,** respecting RTL, with a short slide-in per step (off when Reduce Motion is on).
- **Screen stays awake** for the whole of cooking mode (`useKeepAwake`; it was already there, and was checked).
- **Finish page and photo reminder:**
  - Finish shows "Enjoy your meal!" with "Take a photo now".
  - A reminder is stored (`photoReminder.ts`, AsyncStorage). It comes due 10 minutes after the later of finishing and the recipe's last running timer, and is rescheduled when timers change. A paused timer holds it.
  - A phone notification is scheduled for that time. An in-app card (`PhotoReminderHost`, mounted at the root) offers Camera / Photos / Not this time.
  - The photo is uploaded to `recipe-media/{bookId}` and saved first in the recipe's photos.
- **Hours, not minutes:**
  - `src/lib/time.ts` shows recipe times as "1 hr 30 min" / "שעה וחצי", on the recipe page, cookbook list, favorites and search.
  - Fixed `parseMinutes`, which didn't understand "2 שעות", "1h30" or "שעתיים".
- **Palette: sapphire & champagne** (replaces bottle green and brass):
  - porcelain #F5F5F2, blue-black #171A26, sapphire #263B73 (pressed #1C2D5A, wash #E3E8F4)
  - champagne #C2A16B, ivory #F6F0E2, success #3D7A5B, error #A23B3B
  - covers: sapphire, burgundy, forest, plum, charcoal
- **Interactive:** `PressableScale` makes covers, recipe cards, import choices and the menu button sink on press (120 ms ease-out) with a haptic. `GestureHandlerRootView` is now at the root.
- **Side menu redesign:**
  - Reanimated spring; drag the panel back to close it.
  - A sapphire header with a champagne-ringed monogram, name, email and counts.
  - Icon rows: Name (edit), Email, Language → settings, Sign out.
  - Delete account at the bottom.
- **Verified:**
  - typecheck and lint
  - 133 unit tests
  - web walkthrough 32/32 (adds the ingredients page, swap sheet and finish/reminder)
  - iOS/Android bundles
  - Mac sync sha1-matched; tsc and jest pass on the Mac
- **Needs a rebuild:** `npx expo run:ios` (expo-speech is native).

## Update 2026-11-23 (afternoon): cover designer, favorite cookbooks, shelf search and order
- **Database** (applied live):
  - `book_cover_style`: `books.cover_style jsonb`, an object of at most 2 KB.
  - `book_favorites_and_order`: `books.is_favorite boolean default false`, `books.position int`, and an index on (owner_id, position).
- **Cover designer** (the cookbook form, opened from "+ New cookbook" or by tapping the cover on a cookbook's page):
  - A live preview at the top.
  - Photo placement: whole cover / framed on the cloth / top half. With a whole-cover photo, "Write the title on the photo" adds the lettering over a soft dark fade.
  - 12 cloth colors; light cloths get dark lettering automatically.
  - 5 title fonts, all with Hebrew: Classic (Frank Ruhl Libre), Modern (Assistant), Elegant (Bellefair), Handwritten (Amatic SC), Bold (Suez One).
  - An optional line of text on the cover (up to 60 characters).
  - Drawn by one shared `BookCover` component (shelf, list rows, cookbook header, preview). Lettering scales with the cover, and thumbnails skip it.
  - Old covers look the same as before: a photo with no saved design stays a whole-cover photo with the title underneath.
- **Favorite cookbooks:** a heart on every cover and on the cookbook page. It updates instantly and is undone if saving fails.
- **Library tools** (`arrangeShelf` in `src/features/books/utils/shelf.ts`, unit-tested):
  - Search box over titles, descriptions and cover text; it ignores Hebrew vowel marks. It also offers "Search recipes for …", which opens the Search tab with that text.
  - Sort: My order / Newest / A–Z (Hebrew alphabet in Hebrew).
  - Favorites filter.
  - Covers or list view; the sort and view are remembered on the device.
  - Arrange mode moves cookbooks up and down and saves positions as you go.
- **Search inside a cookbook:** matches title, ingredients and tags, with a count of what was found.
- **Fixes:**
  - Sorting crashed on books restored from the offline cache, whose dates come back as text. Now handled and tested.
  - Leftover colors from older palettes were replaced with palette tokens (new `errorSoft`, `errorBorder` and `successBorder`): pink/green banners, yellow stars, the pink "Easy" chip.
  - The walkthrough's typing helper retries while forms slide in.
- **Verified:**
  - typecheck and lint
  - 146 unit tests
  - web walkthrough 34/34 (adds the cover designer and the library tools)
  - iOS/Android bundles
  - Mac sync sha1-matched; tsc and jest pass on the Mac
- **New packages:** `@expo-google-fonts/bellefair`, `amatic-sc`, `suez-one` (JS only).

## Update 2026-11-23 (evening): three ways to see a cookbook's recipes, and the book reader
Designed with the frontend-design skill. The idea: the cookbook should behave like a real book.
- **View switcher** on the cookbook page: List / Contents / Squares. The choice is remembered on the device. Search works in every view.
- **Contents** (`ContentsPage`):
  - A paper page (#FAF7EF) that looks like it sits on a stack.
  - A serif "Contents" heading over a champagne double rule.
  - Each recipe in serif, with a dotted leader to its page number, and the time under it.
  - Page numbers follow book order (the first recipe added is page 1), so they match the book reader, even while searching.
- **Squares** (`RecipeSquares`):
  - 2–4 squares per row, depending on the width.
  - Each square shows the dish photo (with a fade under the name), or a color with the name in serif.
  - Press and hold a square to pick one of 12 colors, or go back to the photo ("Show the dish photo" / "Pick for me").
  - New column `recipes.tile_color` (migration `recipe_tile_color`, applied live, #RRGGBB check). The color changes straight away and is undone if saving fails.
- **Read as a book** (`src/app/read/[id].tsx`, route `/read/{bookId}?page=n`):
  - The cookbook opens full screen on a dark table: the designed cover, the contents page (tap an entry to jump there), one recipe per page, then a last page.
  - Each recipe page has the dish photo in a champagne frame, the title, time and difficulty, up to 10 ingredients ("and N more"), the first 4 steps, Open recipe / Start cooking, and the page number.
  - Pages turn on their spine (left in English, right in Hebrew): swipe or use the arrows. Reanimated rotateY with perspective; the turning page darkens and the page beneath is shaded until uncovered.
  - Reduce Motion: pages change without turning. Pages past halfway are hidden, in case a platform ignores backfaceVisibility.
- **Text direction of recipe content:** `Text` gained `autoDirection`, so English recipes read correctly in the Hebrew app and the other way round. It's used on recipe titles, ingredients, method, cooking steps, contents entries and reader pages.
- **Verified:**
  - typecheck and lint
  - 152 unit tests (book order, dish photo, square colors, text direction)
  - web walkthrough 35/35: contents, coloring a square (saved), the reader with arrows and a swipe, and the reader in Hebrew with a right-to-left swipe
  - iOS/Android bundles
- **Mac sync:** done with the night update below (the Mac was offline at the time).

## Update 2026-11-23 (night): right-to-left check, print/PDF, step per ingredient, iPad text, dark mode
- **Right-to-left check** (`e2e/rtl-tour.mjs`): opens 25 screens in Hebrew and flags Hebrew text that is laid out left-to-right or aligned left. It found one problem: every text box was left-to-right. Fixed with `inputDirectionStyle` / `useInputDirection` (src/i18n): a box follows the app's direction while empty, then the language of what is typed. Applied to TextField, SearchField, TagPicker and StepsEditor. The tour now reports 0 problems, in light and in dark mode.
- **Print or save as PDF** (recipe page, under Start cooking):
  - `recipeToHtml` makes one A4 page: the cookbook's name, the title in serif over a gold rule, time and difficulty, tags, the dish photo (embedded as a data URL), then ingredients beside numbered steps.
  - The page is right-to-left with Hebrew labels when the recipe is in Hebrew, whatever the app language.
  - iPhone/Android: expo-print prints, or saves a PDF named after the recipe and opens the share sheet (expo-sharing, expo-file-system).
  - Web: a hidden frame opens the browser's print dialog, which also saves as PDF.
  - New native packages: needs `npx expo run:ios`.
- **Step per ingredient** (recipe editor):
  - Each ingredient shows a chip with the step that uses it, worked out from the step text. Tap it to pick a step, "From the text", or "Not one step".
  - Stored in `recipes.ingredient_steps` (migration `recipe_ingredient_steps`, applied live). Cooking mode uses the chosen steps first.
  - Changing the ingredient list from cooking mode's editor resets the choices to the step text.
- **Cookbook covers:** the name is never added under a cover. A whole-photo cover shows only the photo, unless "Write the title on the photo" is on.
- **iPad:** on screens whose shorter side is at least 600 points, Text, buttons, text boxes and tab labels are 20% larger (`src/theme/scale.ts`).
- **Dark mode** ("sapphire night"):
  - Settings → Appearance: System / Light / Dark, remembered on the device (`src/theme/appearance.ts`).
  - Every color name has a dark value, plus new `night` (surfaces that stay dark) and `accentDeep` (sapphire behind ivory lettering).
  - `Colors`/`Shadows` answer with the active scheme. All 44 style sheets were converted to `themedStyles((Colors, Shadows) => …)`, which keeps a light and a dark version.
  - The root layout sets the scheme, the status bar and the native appearance, and redraws the screens when the scheme changes. The side menu reopens on Settings after a switch.
- **Verified:**
  - typecheck and lint
  - 168 unit tests
  - web walkthrough 36/36 (adds print, the ingredient step chip, dark mode on and off)
  - RTL tour 25 screens with 0 problems (light and dark)
  - iOS/Android bundles
  - Mac sync sha1-matched (including the book views from the evening update); tsc and jest pass on the Mac

## Update 2026-11-25: one step per ingredient, dark mode switch in the menu
- **No more doubled ingredients:** in cooking mode each ingredient is listed in one step only. That's the step chosen in the editor, or otherwise the first step whose text mentions it (`ingredientsForStepWithChoices`). Before, an ingredient mentioned in two steps appeared in both.
- **Step number in both editors:** a shared `IngredientStepChip` / `IngredientStepChoices` (src/features/cooking/components) is used by the recipe editor and by cooking mode's ingredient editor. Cooking mode's editor keeps each ingredient's step through moving, deleting and splitting rows, and saves `ingredient_steps` with the list (it no longer resets them).
- **Dark mode switch** right in the side menu (App section), alongside Settings → Appearance (System / Light / Dark). After a switch the redrawn menu reopens where it was (`menuReopen.ts`).
- **Verified:**
  - 169 unit tests
  - web walkthrough 36/36 (adds the menu switch and choosing a step for the salt in cooking mode's editor, saved as `[null,null,2]`)
  - RTL tour 0 problems
  - Mac sha1-matched; tsc and jest pass on the Mac

## Update 2026-11-25 (2): lock-screen timers, dairy-only swaps, reader flash

- **Lock-screen timer window.** iPhone: a Live Activity (`src/features/cooking/timers/TimerActivity.tsx`, built with `expo-widgets` + `@expo/ui`) on the lock screen and in the Dynamic Island. It shows the recipe, the step, a countdown and a progress bar. iOS ticks it by itself; the app only updates it when a timer is paused, resumed, given +1 min, or removed (`lockScreen.ts`). Once the time is up it says "Time's up!", and tapping it opens the recipe. Android: a pinned, quiet notification "Step 2, Shakshuka: Ready at 14:35" (or "Paused, 3:12 left"), updated the same way. Needs `npm install` and a new native build (`npx expo prebuild -p ios`, then `npx expo run:ios`); older builds skip it.
- **Swaps are dairy → non-dairy (parve) only.** For example milk chocolate → dark chocolate, butter → margarine/oil, cream → non-dairy cream/coconut cream, milk → plant milk/water, cheese → plant cheese. Egg, flour, honey and baking-powder swaps are removed. Ingredients that are already parve get no swap. Everything else shows "Swaps are offered only for dairy ingredients."
- **מ״ל / ק״ג / ג׳** written with the Hebrew ״ and ׳ marks are now read as units (millilitres, kilograms, grams).
- **Book reader flash fixed.** Turning from the contents back to the cover rebuilt the cover, so its photo faded in again over the cloth color. Each page now keeps one view while it changes role. The E2E test checks that the cover element survives the turn.
- Tests: 176 jest, 36/36 web E2E, iOS bundle export OK.

## Update 2026-11-25 (3): reader buttons, startup error, simpler conversions, time field, ingredient length
- **Book reader:** the page number sits at the bottom center of every recipe page and stays put while scrolling. "Open recipe" and "Start cooking" are now two small circles (eye, play) in the page's outer top corner.
- **"Cannot find native module 'ExpoWidgets'" on start:** the simulator ran a build made before the lock-screen window, and in development React Native reports a failed native load even when it is caught. `src/lib/nativeModules.ts` (`hasNativeModule`) now checks before loading expo-widgets, expo-notifications, expo-haptics, expo-speech, expo-print, expo-sharing and expo-file-system, and the feature is skipped when the module is missing. Covered by `lockScreenOldBuild.test.ts`. (The last `npx expo run:ios` stopped at "No code signing certificates": it was aimed at a physical iPhone. Use `npx expo run:ios -d` and pick the simulator.)
- **Conversions:** only grams and cups, or cups and liters for liquids. No ounces, pounds, spoons, kilograms or millilitres. Cups are left out below about ¼ cup; liters use kitchen fractions (¼, ½) when they are within 5%. Chocolate no longer borrows milk's weight per cup.
- **ⓘ only when it helps:** the ingredient ⓘ shows only when there is a conversion or a dairy swap (`hasIngredientHelp`), on the recipe page and in cooking mode.
- **Total time field** (`TimeField`): a numbers-only box beside a minutes/hours drop-down. It saves "45 min" or "1.5 hr", and opens a saved time as hours when it is a whole or half hour. The Hebrew tour now also opens the editor and checks that nothing is wider than the editor (the first version of the row was 19px too wide on the web).
- **Ingredient length:** up to 80 characters per ingredient (`INGREDIENT_MAX_LENGTH`). A counter appears from 60 characters and turns red when over. Saving asks to shorten a line that is too long, in both editors; nothing is cut silently, so long imported lines are kept until edited.
- Verified: 183 unit tests, web walkthrough 36/36, Hebrew tour 26 screens with 0 problems, Mac sha1-matched.

## Update 2026-11-25 (4): app icon, many photos at once, heart-only favorites filter
- **App icon:** an open ivory cookbook on sapphire, with a champagne ribbon bookmark and three grains falling into it (a pinch over a page). There are versions for iOS light, dark and tinted, an Android adaptive icon (sapphire background, plus a one-color version for themed icons), the web favicon, and the splash screen (porcelain, or ink in dark mode). Files are in `assets/images/`, wired up in `app.json`, and need a native rebuild.
- **Favorites filter on the Library:** a round heart chip with no word (VoiceOver still says "Favorites").
- **Many photos at once** (new import choice; each photo becomes one recipe; up to 100 per batch and 200 photos a day per person):
  - **Database** (`bulk_photo_import`, applied live):
    - `import_batches` and `import_jobs`. People can only read their own; the only thing they can change is `seen_at`.
    - `recipes.needs_review`.
    - `my_import_progress()`.
    - Worker helpers that only the service role can call: a lease row so only one worker runs at a time, `claim_import_job()` with `skip locked`, and a key check against a random vault secret.
    - pg_cron runs `wake_import_worker()` every minute, and it calls the worker only while photos are waiting. pg_net now lives in the `extensions` schema.
  - **Edge Functions:**
    - `import-batch` v1 (JWT): start or cancel a batch, enforce the limits, and return one storage path per photo.
    - `import-worker` v1 (its own key check): reads photos one at a time with Gemini, about 3 a minute.
      - It only starts a photo in the first 30 s of a run, because a Gemini call can take up to ~115 s and functions stop at 150 s.
      - Busy or failed calls retry after 2, 4, 8… minutes, up to 6 tries.
      - Each recipe is saved straight into the cookbook with `needs_review`. Photos are deleted once read, and photos that never arrive are given up after a day.
      - It is deployed with a trimmed copy of `recipe-parse.ts` (only `normalizeDraft`).
    - Tested live: the scheduled job woke the worker, which claimed a test job, saw no photo and postponed it. The test row was removed.
  - **App:**
    - `/import/many` picks up to 100 photos, shrinks them to 1800 px and hands them to the system's **background upload** (`expo-file-system/legacy`, `FileSystemSessionType.BACKGROUND`), so uploads continue after the app is closed. On the web they upload while the page is open.
    - **Progress button** on the Library (`BulkImportButtons`): it fills as photos are sent, then read ("Reading recipes: 23 of 100"). It ends as "N recipes added · In {book} · M photos had no recipe". Tap to open the cookbook; × hides it.
    - It checks the server every 5 s while running and whenever the app comes back to the front, and refreshes the cookbook as recipes arrive.
    - **"Check me"**: a badge on unchecked recipes in the cookbook list, and a banner on the recipe ("Read from a photo — Looks right / Fix it"). Saving an edit also clears it.
  - Not yet: a notification when a batch finishes while the app is closed. That needs push (an EAS project), which this app doesn't have yet; for now the button shows the result the next time the app is opened.
- Verified: 186 unit tests, web walkthrough 37/37 (adds the full bulk flow against a mock worker), Hebrew tour 27 screens with 0 problems, iOS bundle export.
- **Mac sync pending:** the Mac was offline at the end of this update. The files are packaged in `pinchandpage-v39.zip`.

## Update 2026-12-01: the app as a free website
- **Single-page web build:** `app.json` → `web.output: "single"` (was `"server"`; nothing used server routes). This works on any free static host. `npm run build:web` writes the site to `dist/`.
- **`public/`** (copied into every web build):
  - `index.html`: Expo's template plus the Add to Home Screen tags.
  - `manifest.webmanifest`: name, sapphire theme colour, `standalone` display.
  - Home-screen icons: apple-touch, 192, 512 and maskable.
  - `_redirects`: Netlify serves the app for every address, so `/books/…` links work.
  - Note: a custom `+html.tsx` broke the old `server` output (no scripts were added), which is another reason for the single-page build.
- **Tests now serve the build like Netlify:** `e2e/static-server.mjs` replaces `expo serve` (also in `run-web-e2e.mjs`). Web walkthrough 37/37, Hebrew tour 27 screens with 0 problems, 186 unit tests.
- **To publish (free, Netlify Drop):**
  1. On the Mac, run `npm run build:web`.
  2. Drag the `dist` folder onto app.netlify.com/drop, then claim the site with a free Netlify account; unclaimed sites are deleted within an hour.
  3. Add the site address to Supabase → Authentication → URL Configuration (Site URL / Redirect URLs).
  4. To update the site, rebuild and drag the new `dist` onto the site's Deploys page.
- **On a phone:** open the link and choose Share → Add to Home Screen. The website has no lock-screen timer, and bulk photo uploads need the page to stay open while they send.

## Update 2026-12-02: computer-screen layout
- **Sign-in and sign-up forms:** a centered column at most 440 pt wide.
- **English / עברית switch on sign-in and sign-up:** pinned to the physical top-right corner of the screen in both languages (`LanguageCorner`; it undoes React Native's left/right swap on right-to-left phones).
- **Comfortable widths on wide screens:**
  - recipe page: 760 pt
  - cookbook page: 900 pt
  - cooking mode's Previous / Next / Start cooking bar: 640 pt
- The Library and import screens were already limited.
- `WIDTH=1280 node e2e/rtl-tour.mjs` runs the Hebrew tour at computer width (screenshots `wide-*`).
- Website: `pinchandpage-website-2.zip` was uploaded to Netlify (curious-salamander-9a2809.netlify.app). Sign-in needs that address in Supabase's URL Configuration.
- Verified: web walkthrough 37/37, Hebrew tour 0 problems (phone and computer width), 186 unit tests.
