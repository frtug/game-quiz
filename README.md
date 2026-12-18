# Game Quiz

A stream-ready quiz hub. Pick a game, then either run a live quiz (one question at a time)
or manage the question bank for your stream. Plain HTML/CSS/JS, no build step, so it can be
hosted on GitHub Pages or any static host.

## Current scope

- **Games:** Dead by Daylight is live. PUBG, Resident Evil and Apex Legends are listed as "Coming soon"
  (add them in `assets/js/config.js`).
- **Question types (DBD):**
  - *Identify by icon*: show a perk icon, players name the perk.
  - *Guess from explanation*: show the perk's description, players name the perk.
- **Hints:** up to 3 per question, revealed one at a time with **Show hint**.
- **Timer:** 100 seconds by default. When it runs out the answer is revealed automatically.
  Change it under **Filters & settings**.
- **Filters & settings** (drawer): question types, difficulty, seconds per question, shuffle.
- **Shortcuts:** `S` start, `H` hint, `R` reveal, `Space` next.

## Setup

### 1. Connect the shared Supabase project (SSO with Realm Explorer)

1. Open the Realm Explorer Supabase project → **Project Settings → API**.
2. Create your local `.env` from the template and fill in the values:

   ```bash
   cp .env.example .env
   ```

   ```env
   SUPABASE_URL=https://YOUR-PROJECT.supabase.co
   SUPABASE_ANON_KEY=YOUR-ANON-PUBLIC-KEY
   ```

   Then generate the browser config (this writes the git-ignored `assets/js/env.js`):

   ```bash
   node scripts/build-env.mjs
   ```

   Run it again whenever `.env` changes. `.env` and `assets/js/env.js` are git-ignored, so they are never committed.
   Note that the anon key still ends up in the page the browser loads. Only the `service_role` key
   must stay out of the frontend, and this app never uses it.

3. In the same project, open **SQL Editor**, paste `supabase/schema.sql`, and run it.
   This creates the `quiz_questions` table with Row Level Security, so each user only
   sees and edits their own questions.

Users sign in with their existing Realm Explorer email and password, since they share the
same Supabase auth users.

If `SUPABASE_URL` and `SUPABASE_ANON_KEY` are left empty, the app runs in **demo mode**:
questions are stored in the browser's localStorage and no sign-in is needed.

### 2. Run locally

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

### 3. Deploy

Push to GitHub and enable **Settings → Pages** on the branch you want to publish.
Add your site's URL to Supabase **Authentication → URL Configuration** if you use
email confirmation links.

## Project layout

```
index.html               Game selection (home)
game.html                Game page: Play tab + Questions tab + Filters drawer
assets/css/styles.css    Theme and layout
assets/js/config.js      Supabase keys, game list, question types, quiz defaults
assets/js/store.js       Auth + question storage (Supabase, or localStorage in demo mode)
assets/js/common.js      Shared UI: sign-in dialog, account button, toasts
assets/js/index.js       Home page rendering
assets/js/game.js        Quiz engine (one question at a time, timer, hints) + question manager
supabase/schema.sql      Table and RLS policies
```

## Adding a game or question type

1. Add the game to `GAMES` in `assets/js/config.js` and set `status: "live"`.
2. Add its question types to `GAME_TYPES` (`id`, `label`, `prompt`).
3. Adjust the `renderBody` and form field logic in `assets/js/game.js` if the new type needs
   different inputs (for example, a different media field).
