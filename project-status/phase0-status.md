---
name: Project Status - Phase 0 (Foundation)
description: Verified state of Phase 0 (T0.1–T0.4) after the 2026-11-19 audit and fixes.
type: project
category: project_introduction
keywords:
  - "Phase 0"
  - "Foundation"
  - "NativeWind"
  - "Supabase"
  - "Design System"
usage_scenarios:
  - "Identify current progress"
  - "Review Phase 0 completion"
---

**Phase 0 is complete (verified 2026-11-19).** The hardening migration `20260104000000_security_hardening.sql` is applied to the live project; `supabase/tests/rls_isolation.sql` is ready to run in the SQL Editor.

| Task | Status | Evidence |
|---|---|---|
| T0.1 Project setup | ✅ | Expo SDK 58, Expo Router, TypeScript, Supabase, zod, React Query, SecureStore. **NativeWind v5** (`nativewind` + `react-native-css`, Tailwind 4) configured in `metro.config.js`, `postcss.config.mjs`, `src/global.css`; `lightningcss` pinned to 1.30.1 via `overrides` (newer versions break native CSS compile). Tailwind classes are used by `OfflineBanner` via the `src/tw` primitives. |
| T0.2 Schema and security | ✅ | Tables, RLS, buckets, sign-up trigger. Hardening migration: trigger function moved to the `private` schema (no longer callable via RPC), every policy `TO authenticated` with cached `(select auth.uid())` and explicit `WITH CHECK`, **media buckets private** (served with signed URLs). |
| T0.3 Shared contract | ✅ | `src/shared/types.ts` zod schemas; `src/lib/supabase.ts` client, `uploadMedia(uri, kind, folder, options?)` (signature unchanged, optional progress), `resolveMediaUrl`, `parseStorageUrl`. |
| T0.4 Theme and components | ✅ | Tokens in `src/theme` (StyleSheet) mirrored in `src/global.css` (Tailwind: `bg-paper`, `text-ink`, `bg-accent`…); a unit test fails if they drift. `Screen`, `Text`, `Button`, `Card`, `TextField`; text scales with system font size; 44pt tap targets. |

**Design rules:** Paper `#FDFBE7`, Ink `#1C1917`, Accent `#991B1B`; Fraunces for headings, Source Sans 3 for body. Use `@/theme` tokens with `StyleSheet`, or `@/tw` primitives with Tailwind classes. Never hard-code colors.

**Removed template leftovers:** `explore` route, themed-* / app-tabs / hint-row / web-badge / animated-icon / collapsible components, `src/hooks`, `src/constants`, `scripts/reset-project.js`, template images, unused packages (`@expo/ui`, `expo-glass-effect`, `expo-symbols`, `expo-device`). Package renamed `pinch-and-page`; splash and Android icon backgrounds use the paper color.
