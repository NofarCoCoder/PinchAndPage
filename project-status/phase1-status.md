---
name: Project Status - Phase 1 (MVP streams A–E)
description: Verified state of Phase 1 (Auth, Books, Recipes, Media, Cooking/offline) after the 2026-11-19 audit, fixes and tests.
type: project
category: project_introduction
keywords:
  - "Phase 1"
  - "Auth"
  - "Books"
  - "Recipes"
  - "Media"
  - "Cooking Mode"
  - "Testing"
usage_scenarios:
  - "Review Phase 1 completion"
  - "Prepare for Phase 2"
---

**All five Phase 1 streams are implemented and pass automated tests (2026-11-19).** What remains needs a macOS/Xcode upgrade and a real phone (see "Still to do").

## Streams

| Stream | Status | Notes |
|---|---|---|
| A Auth | ✅ | Email sign-up/in/out, session restored on launch (SecureStore), route guard, profile row via trigger. Google via browser OAuth (verified: both live accounts signed in with Google). **Sign in with Apple removed by decision (2026-11-19).** Note: App Store guideline 4.8 asks apps that offer Google sign-in to also offer an equivalent privacy-focused option such as Sign in with Apple; revisit before App Store submission. |
| B Books | ✅ | CRUD, **grid of covers** (2 / 3 / 4 columns by width), create/edit form with cover upload, delete with confirmation. |
| C Recipes | ✅ | CRUD, book detail list, form with dynamic ingredient rows + zod validation and readable errors, reader with "Start Cooking". |
| D Media | ✅ | Photo library, camera photo, video library, **camera video recording** (3-min cap), image compression, **real upload progress bar**, size/length limits with plain-language errors, swipeable gallery, tap-to-play video, private files via signed URLs cached for offline. |
| E Cooking & offline | ✅ | Big-text step mode, Next/Back, ingredient checklist, keep-awake, persisted React Query cache, **offline banner on Library, Book, Recipe, Favorites and Cooking**. |

## Bugs fixed during the audit
- Web uploads saved files as `…/<id>.blob:http:/localhost…` (broken path). Extension now comes from the MIME type.
- Delete confirmations used `Alert.alert`, which does nothing on web — now `confirmAction()` (`src/lib/dialogs.ts`).
- `Card`'s `description` rendered raw text in a `View` (crash on native).
- `MediaPicker` showed "Preparing…" for 0 ms (status overwritten immediately).
- Missing `.env` crashed the app at import; now shows a setup notice.
- Web tab-bar labels were clipped.
- Auth token refresh now pauses while the app is in the background (Supabase RN guidance).

## Verification (all green)
- `npm run typecheck` — 0 errors · `npx expo lint` — 0 problems
- `npm test` — 7 suites / 45 tests (instructions, storage URLs, file types, media limits, mappers, form schemas, shared contract, design-token drift)
- `npx expo export` — iOS, Android and Web bundles build
- `npm run test:e2e` — 21/21 browser steps against a local Supabase stand-in: sign-in errors, sign-in, create book with cover upload + validation, signed cover URL, recipe validation and save, reader, favorite, cooking steps, offline banner, favorites tab, reload keeps session, edit, delete recipe/book, two-account isolation, sign-out, no console errors.

## Still to do (needs you / a device)
1. **Supabase:** hardening migration **applied 2026-11-19** (buckets private, trigger moved to `private`, policies hardened; security advisor clean except leaked-password protection, which needs the Pro plan). Still to run: `supabase/tests/rls_isolation.sql` in the SQL Editor (every row `passed = true`).
2. **macOS → Xcode:** the Mac runs macOS Sequoia 15.6.1, whose newest Xcode is 26.2; SDK 58 needs Xcode 26.4+. Upgrade macOS (System Settings → Software Update → macOS 27.2.1), then install Xcode 27.2 from the App Store, then `npx expo run:ios`. Already done: `npm install`, template cleanup, iOS project regenerated as `ios/PinchPage`; typecheck, lint and 45 tests pass on the Mac copy.
3. **Integration checklist on a real phone:** sign up → create book → add recipe with photo and video → cook it → airplane mode → reopen recipe → kill and relaunch app. Repeat with a second account. Grandma test. Then TestFlight / Play internal (T3.2).

## Next: Phase 2
Import pipeline (link + photo → `RecipeDraft`), Import UI, share-to-app, search. Favorites tab already exists (Stream J only needs search).
