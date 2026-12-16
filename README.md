# Pinch & Page

A digital family cookbook. Keep recipes in cookbooks you design yourself, import them from a
website, a photo, a video or pasted text, cook step by step with timers, and share a cookbook or
a recipe with a link.

It runs on **iPhone, Android and the web** from one codebase.

- Cookbooks with designed covers, a contents page, colored recipe squares and a book you page through, with bookmarks
- Import a recipe from a link, a photo of a page (or 100 photos at once), a video or pasted text; Google Gemini reads it
- Cooking mode: one step at a time, timers (also on the lock screen in a native build), and a reminder to photograph the dish
- Search by title, ingredient or tag; favorites; print or save a recipe as PDF
- English and Hebrew (right to left), light and dark mode, color themes, fonts and text size
- Share a cookbook or recipe by link; the other person adds their own copy

## What it is built with

| Part | Technology |
|---|---|
| App (phone + web) | [Expo](https://expo.dev) SDK 58, React Native 0.88, Expo Router, React Native Web, TypeScript |
| Data loading and offline | TanStack Query, saved on the device |
| Backend | [Supabase](https://supabase.com): Postgres with Row Level Security, Auth (email + Google), Storage, Edge Functions (Deno) |
| Reading recipes | Google Gemini (free tier works) |
| Tests | Jest + React Native Testing Library, Puppeteer website tests |

## Run it on your computer

### 1. What you need

- **Node.js 22** or newer, and npm
- **A free [Supabase](https://supabase.com) account**, and the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) (`npm install -g supabase`, or `brew install supabase/tap/supabase`)
- **A free Gemini API key** from [Google AI Studio](https://aistudio.google.com/apikey), for the import features
- To try it on a phone: the **Expo Go** app ([iPhone](https://apps.apple.com/app/expo-go/id982107779), [Android](https://play.google.com/store/apps/details?id=host.exp.exponent))

### 2. Get the code

```bash
git clone https://github.com/NofarCoCoder/PinchAndPage.git
cd PinchAndPage
npm install
```

### 3. Create your Supabase project

1. In the [Supabase dashboard](https://supabase.com/dashboard), create a new project. Note its **project ref**,
   the part before `.supabase.co` in the Project URL.
2. **One edit before uploading the database:** in
   `supabase/migrations/20260112000000_bulk_photo_import.sql`, replace the project ref in
   `https://ducjoeexdqdqjgnkhvqs.supabase.co/functions/v1/import-worker` with **your** project ref.
   This is the address the background job calls for bulk photo imports.
3. Upload the database (tables, security rules, storage folders, scheduled job):

   ```bash
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push
   ```

4. Give the server functions your Gemini key, then upload them:

   ```bash
   supabase secrets set GEMINI_API_KEY=your-gemini-key
   supabase functions deploy import-link import-photo import-text import-video import-batch share delete-account
   supabase functions deploy import-worker --no-verify-jwt
   ```

   `import-worker` checks its own key (kept in the database vault), so it skips the usual
   sign-in check. Every other function requires a signed-in user.

5. Sign-in settings, under **Authentication** in the dashboard:
   - **URL Configuration:** set **Site URL** to where the website will live (for local testing,
     `http://localhost:8081`). Add the same address with `/**` at the end under **Redirect URLs**.
   - **Sign In / Providers → Email:** decide on **Confirm email**. With it on, people must click a
     link in an email before they can sign in. Supabase's built-in email sender only allows a
     couple of emails an hour and is meant for testing, so either turn it off, or add your own
     email sender under **Emails → SMTP Settings**.
   - **Google sign-in (optional):** turn on the Google provider and follow
     [Supabase's guide](https://supabase.com/docs/guides/auth/social-login/auth-google).

### 4. Connect the app to your project

```bash
cp .env.example .env
```

Fill in `.env` from **Project Settings → API** in the dashboard:

```bash
EXPO_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_...   # the Publishable (or anon) key
```

Both values are meant to be public: they ship inside the app, and the database's Row Level
Security rules decide what each person may see. **Never** put the `service_role` or secret key in
`.env`, or anywhere in the app.

### 5. Start it

```bash
npx expo start
```

- Press **`w`** to open the website in your browser.
- Scan the QR code with **Expo Go** (Android) or the iPhone **Camera** app to open it on your phone.

Create an account in the app, and you're in.

## Checks

```bash
npm run typecheck   # TypeScript
npm run lint        # ESLint
npm test            # unit and screen tests (Jest)
npm run test:e2e    # builds the website and clicks through it against a pretend Supabase (needs Google Chrome)
```

The website tests run against `e2e/mock-supabase.mjs`, a small stand-in for Supabase, so they
never touch your real project. `e2e/fit-cards.mjs` checks that every pop-up fits the screen at five
sizes from a small phone to a large monitor.

## Put the website online

```bash
npm run build:web       # makes the website in dist/
```

Upload the `dist` folder to any static host, for example [Netlify](https://app.netlify.com/drop)
(drag and drop), [Cloudflare Pages](https://pages.cloudflare.com) or
`eas deploy` ([EAS Hosting](https://docs.expo.dev/eas/hosting/get-started/)). Two things to change for
your own address:

1. In Supabase, add the website's address to **Site URL** and **Redirect URLs** (step 3.5 above).
2. In `src/lib/site.ts`, set `WEBSITE_ORIGIN` to your address. Links shared from the phone app point there.

Two files name the Supabase project, so replace `ducjoeexdqdqjgnkhvqs` with your project ref in
both: `public/_headers` (the website's security rules, which list the servers it may talk to) and
`public/index.html` (an early connection that makes the first load faster).

## Native builds (lock-screen timer, share from other apps)

Expo Go covers almost everything. A few features need the app built for the phone itself: the
live timer on the lock screen, and "Share → Pinch & Page" from Safari or other apps.

```bash
npx expo run:ios       # needs a Mac with Xcode
npx expo run:android   # needs Android Studio
```

Or build in the cloud with [EAS Build](https://docs.expo.dev/build/introduction/). Change the app
identifiers in `app.json` (`ios.bundleIdentifier`, `android.package`, and the App Group) to your own
first. The `ios/` and `android/` folders are generated from `app.json` and are not kept in git.

## Project layout

```
src/
  app/            pages (Expo Router: every file here is a page)
  features/       one folder per feature: auth, books, recipes, import, cooking, media, search, settings, share
  components/ui/  shared building blocks (buttons, fields, cards)
  styles/screens/ styles for the pages in src/app (kept outside it, since every file there becomes a page)
  theme/          colors, fonts, palettes and dark mode
  i18n/           English and Hebrew text
  lib/            Supabase client, data cache, site address and other helpers
supabase/
  migrations/     the database, in order
  functions/      server code (Edge Functions)
e2e/              website tests and the pretend Supabase they run against
```

Each component keeps its styles next to it in `Name.styles.ts`.

## Free-tier limits worth knowing

- **Supabase free:** 500 MB database, 1 GB of photos, 5 GB of downloads a month. A project with no
  activity for a week is paused; open the dashboard to wake it.
- **Gemini free:** a small daily number of requests, shared by everyone using your copy of the app.
  The app also limits each person (for example 40 photo imports a day). See your limits in
  [AI Studio](https://aistudio.google.com/rate-limit).
- **Netlify free:** 300 credits a month; each new upload of the website costs 15.

## License

MIT. See [LICENSE](LICENSE).
