# PinchAndPage Project Status

## Current status: Phases 0, 1 and 2 complete in code (2026-11-19)

- Phase 0 (T0.1–T0.4) and Phase 1 (Streams A–E): done.
- Phase 2 (Streams F–J): link and photo import Edge Functions are live; the import chooser, review screen, share-to-app and search are built.
- 2026-11-22: English/Hebrew languages (with right-to-left), recipe tags (built-in + your own, suggested on import, search filter), Google sign-in and web camera fixes.
- Typecheck and lint clean · 82 unit tests · 25/25 end-to-end web steps · iOS/Android/Web bundles · native prebuild OK.

Details: `project-status/phase0-status.md`, `phase1-status.md`, `phase2-status.md`.

## Blocking items outside the code
1. Add the `GEMINI_API_KEY` secret (free key from Google AI Studio) to the Supabase Edge Functions; TikTok, photo import, and sites without recipe markup need it. `OPENAI_API_KEY` also works as an alternative.
2. Run `supabase/tests/rls_isolation.sql` in the Supabase SQL Editor.
3. Upgrade macOS → Xcode 27.2, then `npx expo run:ios` (development build; share-to-app needs it).
4. Run the Phase 2 acceptance checks (5 sites, 2 TikToks, handwritten and printed cards, sharing from TikTok), then ship a TestFlight / Play internal build.

## Next focus: Phase 3 (polish and release)
Including a real app icon (the Expo template icon is still in place).

## How to work in this repo
- Install packages with `npx expo install <pkg>` (SDK-matched versions).
- Style with `@/theme` tokens (StyleSheet) or `@/tw` primitives (Tailwind classes); both share the same "Decorated Book" palette.
- Media URLs stored in the database are canonical storage URLs; display them with `MediaImage` / `useMediaUrl`, which sign them for the private buckets.
- Before finishing a task: `npm run typecheck && npx expo lint && npm test` (and `npm run test:e2e` for UI flows).
- Imports always end on `/import/review`; nothing is saved until the person taps Save.
