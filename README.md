# Game Quiz

A stream-ready quiz hub built with Next.js (App Router). Pick a game, then either run a live
quiz (one question at a time) or manage the question bank for your stream.

## Current scope

- **Games:** Dead by Daylight is live. PUBG, Resident Evil and Apex Legends are listed as "Coming soon".
- **Question types (DBD):** *Identify by icon* (shows an image) and *Guess from explanation* (shows a description).
- **Hints:** up to 3 per question, revealed one at a time.
- **Timer:** 100 seconds by default; the answer is revealed automatically when it runs out.
- **Filters & settings:** question types, difficulty, seconds per question, shuffle.
- **Shortcuts:** `S` start, `H` hint, `R` reveal, `Space` next.

## Setup

Requires Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local
# edit .env.local and fill in NEXT_PUBLIC_SUPABASE_ANON_KEY
npm run dev
```

Open <http://localhost:3000>.

### Supabase (shared with Realm Explorer, SSO)

1. In the Supabase project, open **Project Settings → API** and copy the anon public key into
   `.env.local` as `NEXT_PUBLIC_SUPABASE_ANON_KEY`. The URL is already set.
2. In **SQL Editor**, run `supabase/schema.sql`. This creates `quiz_questions` with Row Level
   Security, so each user sees and edits only their own questions.

Users sign in with their existing Realm Explorer account.

If the Supabase values are empty, the app runs in **demo mode**: questions are stored in the
browser's localStorage and no sign-in is needed.

### Secrets

- `.env.local` and `.env` are git-ignored, so they are never committed.
- `NEXT_PUBLIC_*` values are bundled into the page the browser loads. Only the anon public key
  belongs there. Never put the `service_role` key in this project.

### Build and deploy

```bash
npm run build
npm start
```

Deploying to Vercel or another Next.js host: add `NEXT_PUBLIC_SUPABASE_URL` and
`NEXT_PUBLIC_SUPABASE_ANON_KEY` as environment variables in the host's settings. Do not commit them.

## Project layout

```
app/
  layout.tsx                 Root layout and global providers
  page.tsx                   Game selection (home)
  games/[game]/page.tsx      Game page (static, one per live game)
  globals.css                Theme and layout
components/
  providers.tsx              Auth state, sign-in dialog, toasts
  account-button.tsx         Header sign-in / sign-out button
  site-header.tsx            Shared header
  game-view.tsx              Game page: tabs, question bank loading
  quiz-player.tsx            Quiz engine (one question at a time, timer, hints, shortcuts)
  question-manager.tsx       Question table and add/edit form
  filters-drawer.tsx         Filters & settings drawer
lib/
  config.ts                  Games, question types, difficulties, quiz defaults
  supabase.ts                Supabase client (null in demo mode)
  store.ts                   Auth and question storage (Supabase or localStorage)
  use-stored-state.ts        localStorage-backed state for settings
  types.ts, utils.ts
supabase/schema.sql          Table and RLS policies
supabase/auric-coins.sql     Auric coins for databases created before they existed
supabase/coin-wallet.sql     Viewer wallets, collectibles and !redeem (run after auric-coins.sql)
supabase/coin-badges.sql     Badges viewers reach by winning coins (run after coin-wallet.sql)
```

## Adding a game or question type

1. Add the game to `GAMES` in `lib/config.ts` and set `status: "live"`. A live game gets a page at `/games/<id>` automatically.
2. Add its question types to `GAME_TYPES` (`id`, `label`, `prompt`).
3. If a new type needs different inputs, update the form in `components/question-manager.tsx`
   and the display in `components/quiz-player.tsx`.
