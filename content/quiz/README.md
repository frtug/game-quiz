# Game quiz content plan

Goal: a bank of quiz questions for the most-streamed games, so streamers can run a quiz on stream and get chat to guess along. This folder holds the question data. The site reads it through a generated Supabase seed.

## Games and order

| # | Game | Folder | Status |
|---|------|--------|--------|
| 1 | Resident Evil series | `re/` | 100 questions |
| 2 | PUBG: Battlegrounds | `pubg/` | 100 questions |
| 3 | Grand Theft Auto V | `gta5/` | 100 questions |
| 4 | Grand Theft Auto VI | `gta6/` | 10 questions, marked for verification |
| 5 | League of Legends | `lol/` | 11 questions, some marked verify |
| 6 | Counter-Strike 2 | `cs2/` | 13 questions, some marked verify |
| 7 | World of Warcraft | `wow/` | 14 questions, some marked verify |
| 8 | VALORANT | `valorant/` | 14 questions, some marked verify |
| 9 | Minecraft | `minecraft/` | 13 questions, some marked verify |
| 10 | Path of Exile 2 | `poe2/` | 10 questions, most marked verify |
| 11 | Mobile Legends: Bang Bang | `mlbb/` | 10 questions, most marked verify |
| 12 | Free Fire | `freefire/` | 11 questions, most marked verify |

The top games in the list above were taken from public Twitch and YouTube Gaming rankings reported in December 2026 (Twitch: League of Legends, Counter-Strike, World of Warcraft, VALORANT, Minecraft, Path of Exile 2; YouTube: Mobile Legends, Free Fire). Dead by Daylight is also on the site with its own question bank. Rankings change often, so confirm the list before each new batch of games. Questions marked `verify` have not been checked against an official source yet.

## Question types and sources

- **Type: text.** Every question is written text (no picture). This works now.
- **Picture questions (later).** The official picture sources are the publishers' press kits (Capcom, Krafton, Rockstar). Their terms usually allow press use, not reuse on a commercial site. Before using any image, check the publisher's press or fan-content policy and save a licence note in `game.json`. Do not hotlink random CDN images.
- **Data sources.** There is no official trivia API for these games. Use these to check facts:
  - Official sites: capcom.com (Resident Evil), pubg.com (PUBG), rockstargames.com (GTA).
  - Wikipedia and the Fandom wikis (CC BY-SA, so link back to them if quoting).
  - IGDB (needs a Twitch developer client, gives release years and developers) or RAWG (free key, screenshots and metadata). Check each API's terms before storing data.
  - Steam Store API (no key) for release dates and developers on PC.

## Structure

```
content/quiz/
  README.md             this plan
  re/
    game.json           game name, categories, sources, verification notes
    questions.json      the question bank (array)
  pubg/...
  gta5/...
  gta6/...
```

## Question format (`questions.json`)

Each entry is one object. Only `q` and `a` are required.

```json
{ "q": "Which company created the Resident Evil series?", "a": "Capcom", "alt": ["Capcom Co."], "d": "easy", "m": "lore" }
```

| Key | Meaning |
|-----|---------|
| `q` | question text, shown on stream |
| `a` | the correct answer, shown as the reveal |
| `alt` | optional list of other accepted spellings, used by the answer checker |
| `d` | difficulty: `easy`, `medium` or `hard` |
| `m` | mode / category, must match a `categories[].id` in `game.json` |
| `verify` | optional `true` when the fact must be checked before going live |

Hints are generated automatically (word count, first letter, letter count, category), the same way the Dead by Daylight questions are built.

## Adding questions

1. Open `<game>/questions.json`, add an object to the array, keep the same keys.
2. Check the category id exists in `<game>/game.json`.
3. Run `node scripts/build-quiz-seed.mjs`. It checks every file and writes `supabase/seed-quiz-games.sql`.
4. Run that SQL once in the Supabase SQL Editor after `supabase/schema.sql`.

The build script fails with a clear message when a key is missing, a difficulty is wrong, a category is unknown, or a question is duplicated.

## Checks before publishing

- Every fact is either checked against an official source or marked `"verify": true`.
- GTA 6 facts were written from the publisher's announcements. Its release status changed during 2025 and 2026, so check it again before going live.
- No question depends on a patch-specific value (weapon damage, drop rates, ranks), since those change.
