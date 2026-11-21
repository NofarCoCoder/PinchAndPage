# Recipe App Project Context — Pinch & Page

## Vision
A mobile app (iOS and Android) that serves as a digital archive for recipes, designed to digitize and organize physical/handwritten recipe books and media (TikTok, etc.) into a structured, beautiful "Book" system. The phone is the primary device: users snap photos of recipe cards, share links straight from other apps, and cook with the app propped up in the kitchen.

## Platform Strategy
- **Primary targets:** iOS (iPhone) and Android phones, with tablet support as a secondary layout.
- **Website / desktop:** Not part of the MVP. Kept possible for the future (see "Future: Web Version").
- **Distribution:** App Store (Apple Developer Program, $99/year) and Google Play (one-time $25 fee). Use TestFlight and Play internal testing for early users.

## Primary Goals (MVP)
1. **Digitalization:** Provide a seamless way to convert a physical/abstract source (photo, link, note) into a structured digital recipe.
2. **Organization:** Allow users to group recipes into different "Books" (e.g., "Grandpa's Traditional", "Desserts").
3. **Rich Media:** Support for images and videos within every recipe entry.
4. **Multi-Source Input:**
   - Manual entry via a standard form.
   - Link-to-Recipe parsing (TikTok, Web).
   - Photo-to-Digital conversion (Camera + Vision/OCR).
5. **Cooking-Friendly:** Recipes must be comfortable to follow on a phone while cooking.

## Technical Stack
- **Framework:** Expo (React Native) with TypeScript, using Expo Router for navigation. Single codebase for iOS and Android.
- **Styling:** NativeWind (Tailwind CSS for React Native). Design: "Decorated Book" / Warm & Organized.
- **Database & Backend:** Supabase (PostgreSQL, Auth, Storage for media, Row Level Security so users only see their own data).
- **Server-side logic:** Supabase Edge Functions for anything that needs secrets or heavy work (AI calls, link scraping). API keys never ship inside the app.
- **AI/Analysis:** OpenAI/Vision API, called only from Edge Functions, for analyzing links and converting photos to text.
- **Native capabilities (Expo modules):**
  - `expo-camera` / `expo-image-picker`: capture or choose recipe photos.
  - `expo-video` / `expo-image`: play and display recipe media.
  - `expo-keep-awake`: keep the screen on in Cooking Mode.
  - `expo-secure-store`: store the auth session securely.
  - Share-sheet receiving (a community share-intent library plus config plugin): lets users share a TikTok/web link directly into the app.
- **Build & release:** EAS Build and EAS Submit (Expo Application Services) for store builds. EAS Update for over-the-air fixes to JavaScript code.
- **Offline:** Local cache of recipes (e.g., SQLite or a query cache with persistence) so saved recipes open without a connection.

## Key Features
### Phase 1 (MVP)
- **Auth:** Sign in with email, Apple, and Google (Apple sign-in is required on iOS if other social logins are offered).
- **Books:** Create/Delete/Edit "Books".
- **Recipe Management:** Create/Edit/Delete "Recipes" associated with a Book.
- **Media Support:** Take or upload photos and videos for each recipe, with file size limits and compression before upload.
- **Basic View:** "Book" browse view (a shelf of book covers) and "Recipe Detail" view.
- **Cooking Mode:** Large text, one step or ingredient list at a time, screen stays awake, big tap targets, works one-handed.
- **Offline viewing:** Previously opened recipes remain readable without a connection.

### Phase 2 (Enhancements)
- **Import Engines:**
  - **Share-to-App:** Share a TikTok/web link from another app straight into Pinch & Page, which opens a review screen with the parsed recipe.
  - **Link Parsing:** Automatically strip ingredients and instructions from a provided URL (Edge Function).
  - **Vision Processing:** Photograph a handwritten recipe with the in-app camera; AI extracts the data into an editable draft. The user always reviews and corrects before saving.
- **Favorites:** Quick-access "pinned" recipes.
- **Push notifications:** Optional (e.g., cooking timers, import finished).

### Phase 3 (Ideas)
- Sharing a Book with family members (collaborative Books).
- Search across all recipes and ingredients.
- Shopping list generated from selected recipes.
- Web version (see below).

## Data Model (Initial)
- **Book:** `id`, `title`, `description`, `cover_image_url`, `owner_id`, `created_at`
- **Recipe:** `id`, `book_id`, `title`, `ingredients` (JSON/Array), `instructions` (Text), `prep_time`, `difficulty`, `media_urls` (Array of Image/Video URLs), `source_type` (manual / link / photo), `source_url` (nullable), `is_favorite`, `created_at`, `updated_at`
- **User:** `id`, `username`, `profile_picture`

All tables use Supabase Row Level Security (`owner_id = auth.uid()`).

## Non-Functional Requirements
- **Accessibility:** Easy to use for people who aren't tech-savvy (the "Grandma" test). Support system text scaling (Dynamic Type on iOS, font scale on Android), high contrast, VoiceOver/TalkBack labels, and minimum 44pt tap targets.
- **Phone-First Design:** Designed for one-handed use on a phone first; tablets get a roomier layout. Users should be able to follow a recipe easily while cooking, with the screen staying awake.
- **Performance:** Fast launch, smooth scrolling in lists, lazy-loaded and compressed media.
- **Offline-Tolerant:** Kitchens have bad Wi-Fi; reading saved recipes must not require a connection.
- **Privacy & Security:** Recipes are private by default; secrets live only in Edge Functions; follow App Store / Play Store privacy disclosure requirements (including for photos sent to AI services).
- **Cost Control:** Per-use AI costs and video storage/bandwidth can grow quickly. Set upload size limits, compress media, and rate-limit imports per user.
- **Aesthetic:** The UI should feel like a "Book," not a spreadsheet. Clean typography (a serif for titles and handwriting-inspired accents), warm paper tones, ample white space, and subtle page-turn style transitions.

## Architecture Notes
- Keep business logic (recipe validation, ingredient parsing, import mapping) in plain TypeScript modules, separate from UI components, so it can be reused by a future web app.
- Define shared types for Book/Recipe/User in one place; consider a monorepo layout (`apps/mobile`, `packages/shared`) from the start.
- All AI/import work goes through Edge Functions with a consistent response shape (a draft recipe object), so every import source produces the same editable draft.

## Future: Web Version
Two ways to add a website later, both reusing the same Supabase backend:
1. **Expo web (react-native-web):** Run the same code in a browser. Least effort; good for an app-like experience.
2. **Separate Next.js site:** Better for SEO, public recipe pages, and desktop layouts. Share types and logic through the shared package.

Decide based on whether the website is for logged-in users managing recipes (Expo web is enough) or for public/discoverable content (Next.js).

## Out of Scope for MVP
- Website/desktop client
- Public recipe discovery or social feed
- Payments / subscriptions
