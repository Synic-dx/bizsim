# AGENTS.md: Business Simulation Game ("bizsim")

Handoff notes for coding agents. Read this before changing anything. Last updated 2026-11-30.

## What this is

A live, in-person business game for a college event: **"Business Simulation Game – Analytica × Appl-i × 180DC × Econom-i"**. Teams run a TV channel. In each round they pick a genre for 4 time slots (7/8/9/10 PM), spend on marketing, and may attack one rival. Scoring is server-side. An organiser (admin) drives the game from a control room, and a big screen (projector) shows progress. Most cash at the end wins.

- Repo: GitHub `Synic-dx/bizsim`, branch `main`. Pushing to `main` deploys to Vercel (functions pinned to region `bom1` in `vercel.json`, next to the Mumbai Supabase DB).
- The owner asks for commits and pushes explicitly. Commit messages end with a `Co-Authored-By` line naming the agent.
- Design: dark, "TV control room" look, no generic AI look. Every page has an ambient animated glow backdrop (`body::before` in globals.css); the landing hero has original night-city art (`lib/city-svg.ts` → `/bg/city.svg`). Tailwind v4 with custom component classes (`.key`, `.panel`, `.field`, `.label`, `.display`). Must be responsive (phones for players, laptop for admin, projector for the big screen).

## Stack

- Next.js 15.5 App Router, React 19, TypeScript, Turbopack (`next dev --turbopack`, `next build --turbopack`).
- Supabase Postgres + Realtime. The service-role key is server-only (`lib/supabase.ts`, `import "server-only"`). The browser client (`lib/supabase-browser.ts`) uses the anon key and is only used to listen to Realtime on `game_state`.
- Auth.js v5 (`next-auth@5.0.0-beta.32`), JWT sessions, in `auth.ts`. Wrappers are in `lib/session.ts`.
- Tailwind v4 (`app/globals.css`). Custom classes live in `@layer components` so utilities can override them.
- No UI library. Shared UI is in `components/ui.tsx`, game visuals in `components/game.tsx`, the newspaper/favourites/past nights in `components/news.tsx`, and in-app dialogs/toasts in `components/dialogs.tsx`.

## Commands

```bash
npm run dev      # next dev --turbopack (use -p 3123 for the e2e scripts)
npm run build    # production build
npx tsc --noEmit # type-check
npx eslint .     # lint
npm test         # vitest (BLOCKED on the owner's Windows machine, see below)
```

Env vars (`.env.local`, see `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SESSION_SECRET`, `ADMIN_PASSWORD`. Never commit or print them.

### Windows / OneDrive gotchas (the owner's machine)

- The repo is inside OneDrive. If dev/build fails with `EINVAL: invalid argument, readlink ...\.next\...`, run `rm -rf .next` and retry.
- `npm run build` sometimes fails with `next/font/google queries have exactly one entry` (a Google Fonts network blip). Retry; it passes. **Only push after checking the build's exit code.** Twice a failed build was pushed by a `cmd | grep && git push` chain.
- `vitest` is blocked by Windows Smart App Control (rolldown native binding). To check pure modules, compile them with `npx tsc lib/<file>.ts lib/constants.ts --outDir <tmp> --module commonjs --target es2020 --skipLibCheck` and run a small `node` assert script.
- Browser e2e checks used `puppeteer-core` with the system Chrome (`C:/Program Files/Google/Chrome/Application/chrome.exe`) against `localhost:3123`. These scripts are not in the repo. They always created temp games/teams with "(temp)" names and deleted exactly those rows afterwards.

## Game rules (current)

Defined in `lib/constants.ts` (`DEFAULT_RULES`). Stored per game in `games.*` columns, defaults in `app_settings.default_rules`.

- Start cash ₹200 Cr. 1 viewer = ₹1 Cr revenue.
- Slots: 7 PM 120 viewers / show ₹8; 8 PM 240 / ₹30; 9 PM 180 / ₹20; 10 PM 60 / ₹3.
- Genres: Crime Drama, Reality, News, Comedy, Sports, Documentary (`CRIME, REALITY, NEWS, COMEDY, SPORTS, DOCU`). A Rerun (genre `null`) is free and earns nothing.
- At least 2 real shows per round (`min_real_shows`, with a waiver when cash is too low; see `lib/rules.ts`).
- Marketing ₹0–20 per slot (`marketing_cap` = 20; changed from 40 in migration `010_marketing_cap_20`). Attack costs ₹12, halves one rival's slot (once at most), and the lost viewers switch off.
- Scoring (`lib/scoring.ts` `scoreRound`, pure): want = slot viewers × genre%. Alone on a genre → all of it. Shared → ⅓ split equally + ⅔ split in proportion to marketing (equal split if nobody markets). Profit = viewers − show cost − marketing; the attack cost is charged per round.
- **2 practice rounds (round_no -1 and 0) + 7 scored rounds (1..7); half-time after round 4** (`PRACTICE_ROUNDS`, `FIRST_ROUND`, `TOTAL_ROUNDS`, `HALFTIME_AFTER`). Use `isPractice(n)` / `roundName(n)` ("Practice 1", "Practice 2", "Round n"). Never test `=== 0` for practice. Practice money is separate and wiped when Round 1 starts; standings only use rounds >= 1. Practice screens show a "doesn't count" banner, and practice results hide the leaderboard. The DB check allows `round_no` -1..14 (migration `011_two_practice_rounds`).
- 3-minute decide timer (`decide_seconds` 180).
- Teams are 1–2 players. Only the leader registers, on the laptop they play from.

### Genre shares, events, and what players see

- Players **never see genre shares before the round locks**. They see "What's going on": 1–2 news events per night, stored one per line in `rounds.headline`, styled as a newspaper.
- **Public baseline ("normal night")**: every genre gets 15% of a slot's viewers, and the slot's **favourite** gets +10 (25%). Favourites: 7 PM News, 8 PM Sports, 9 PM Crime, 10 PM Docu. Constants: `NORMAL_SHARE`, `FAVOURITE_BONUS`, `FAVOURITE_SHARE`, `SLOT_FAVOURITE`, `normalNight()`.
- **Default nights** are in `lib/default-nights.ts` (SERVER ONLY: never import it from a client component, or the secret shares ship in the bundle). Each night has 1–2 themes. Each theme has zero-sum, round-number nudges (+20 big theme, +10/+15 smaller, −5 for losers), either for every slot (`effects`) or only for named slots (`at`). Shares = baseline + nudges exactly; the normalise step is only a safety net. Themes are honest: the genre a theme points at really gains. No traps.
- `NIGHTS` / `DEFAULT_NIGHTS` are keyed by round number (-1..7). The 7 real nights: Election day, World Cup final (+10 PM docu), Comedy festival, Moon landing doc, Olympics + dating scandal, Murder-mystery reveal, Festival night + Kabaddi final.
- New games get these nights automatically (`createGame` → `ensureDefaultNights`). `startRound` also fills any missing round. Admin → Game data can edit any round and "Reset to default nights".
- When shares become visible (`lib/view.ts`): teams and the big screen see `ratings` only in phases `revealing` and `results`. Admins see them in every phase. After the reveal, `SharesTable` (components/game.tsx) shows them at the top of the reveal/results screens.
- While reading/deciding, players see the **last 3 locked rounds** (events + real shares) via `view.past` → `PastNights` (components/news.tsx).
- At the start of each round a full-screen **NewsIntro** types out the newspaper and then shrinks into the on-page box (FLIP to the element with id `news-box` on /play, `screen-news` on the big screen). It plays once per round per browser (sessionStorage), and a tap skips it.

## Phase machine

`lib/phase.ts` `nextStep()` gives the single next action. Phases: `lobby → ratings ("What's on") → deciding (timer) → locked → revealing (reveal_slot 0..3) → results → next round`, starting at practice round -1, with `halftime` after round 4 and `finished` after round 7. `lib/game.ts` `advance()` executes it. `advancePhase(gameId, expect)` rejects stale clicks when `expect` (phase, reveal_slot) doesn't match; the Live page's main button passes it. During `deciding`, the host's main button is **"Lock & reveal 7 PM"** (`lock_reveal`): one press stops the timer, locks + scores, and goes straight to `revealing` slot 0. Locking always clears `timer_ends_at`. `autoLockIfDue` locks (only) when the timer has expired (checked whenever a view is built); the host then presses "Reveal 7 PM".

## Realtime / live updates

- Every admin action goes through `logAdmin()`, which calls `touchGame()` (bumps `game_state.updated_at`). Team join and setReady also touch it.
- `components/useLive.ts`:
  - `useLive(fetcher, {gameId, fast, fastMs, slowMs})` subscribes to Realtime `postgres_changes` on `game_state` (filtered by game). It refetches with a queued "again" flag, so no update is dropped, and polls as a safety net (1.5 s fast/when Realtime is down, ~4 s otherwise). It also refreshes on focus, online and visibility.
  - `feed(kind, params)` does a GET to `/api/live/[kind]` (`app/api/live/[kind]/route.ts`). The kinds are `me`, `screen`, `control`, `leaderboards` and `public-leaderboard`. **Live polling uses plain GETs, not server actions**, because server actions run one at a time per browser and made real clicks wait behind polls.
  - It also runs a **1-second version check**: it reads `game_state.updated_at` directly from Supabase with the anon key (read-only policy) and refetches immediately when it changes. This covers dropped Realtime events. It returns `syncing`, `lastSync` and `realtime` for `components/SyncButton.tsx`, the small spinning refresh button at the top right of the team page, big screen and admin Live.
  - **Team writes** (save plan, lock in) go through `POST /api/team/[action]` (`save`, `ready`), not server actions. Server-action ids change with every deploy, which left open pages stuck on "Connection lost. Retrying…" after a mid-game deploy. Keep live-path calls on fixed URLs.
  - `PlayClient` keeps the last good state when a refresh fails, so the plan editor never unmounts. `PlanEditor` stores `{draft, base, dirty}` in localStorage; unsaved edits win over the server copy after a refresh or reload unless a teammate saved something newer.
  - `useAutoReload(gameId, load)` is used by the admin Teams and Results pages. It skips the reload while an input is focused.

## Auth & sessions

- `auth.ts` Credentials providers:
  - `team` (team name + hidden passcode; used by register and admin login links via `/resume?team=&code=`);
  - `leader` (**resume as team leader**: team name + leader's roll number, DB function `resume_team`, 5-try lockout for 10 min);
  - `admin` (`ADMIN_PASSWORD`, admin session limited to 8 h via `adminUntil`).
- Team JWT sessions last 30 days. There is no team login UI with passwords: registration generates a hidden passcode and signs the laptop in.
- Landing right pane (`app/page.tsx`): registration only (`RegisterForm`). If this browser already has a team, it shows "Go to your channel".
- **Resume is unlisted on purpose**: `/resume` (no params) shows `app/resume/ResumeForm.tsx` (team name + leader's roll number). It isn't linked anywhere and is `noindex`; organisers give the URL to a leader who asks. `/resume?team=&code=` is still the admin's one-click login link (Admin → Teams).
- A team already in a game goes straight to `/play` (no game code). Otherwise `/play` sends them to `/join` to type the 6-character game code shown on the big screen.
- `lib/session.ts`: `getTeamId`, `isAdmin`, `signInTeam`, `signInLeader`, `signInAdmin`, `endSession`.

## Data model (Supabase, schema `public`, RLS on everywhere)

`games` (code, status draft/open/running/finished, rules columns, screen_key) · `game_state` (one row per game; published to Realtime; anon read-only) · `rounds` (round_no, headline = events one per line, spike_genre, ratings_shown_at, locked_at, published_at) · `ratings` (round_id, slot_code, genre_code, pct whole %) · `teams` (name, name_key, passcode_hash, created_by_student_id, failed_logins, locked_until, is_active) · `team_members` (team_id, student_id, is_creator) · `game_teams` (game_id, team_id, last_seen, …) · `plans` + `plan_slots` (version, ready_at) · `slot_results` · `ledger` (cash is ledger-based: `computeCash`) · `students` (459 rows: IPM batches 2024/2025/2026; email optional and unindexed) · `admin_log` · `app_settings` (registration_open, default_rules) · `genres`, `slots`.

Key DB functions: `register_team` (max 2 players; "Already part of {team} created by {leader}"), `login_team`, `resume_team`, `search_students` (name/roll search, returns team_leader), `save_plan` (refuses if ready unless forced), `apply_round_scoring`, `set_team_passcode`, `admin_sql`.

Migrations: the repo has `supabase/migrations/001..011`. The live DB was migrated through the Supabase MCP, and some live names differ from the repo files (e.g. live `008_fourteen_rounds` = repo `007_fourteen_rounds.sql`). Both are the same schema. Add new changes as `012_*.sql` and apply them to the live project.

**Privacy:** student names, roll numbers and emails live only in the DB. Never commit them or paste them anywhere external. `supabase/demo_students.sql` is demo data only.

## Code map

- `app/page.tsx`: landing (hero + registration pane) and `components/EventGuide.tsx` (the player guide: running order, "How viewers choose", presenter money demos, tips, cheat sheet). No organiser-only info belongs on the landing page.
- `app/play/PlayClient.tsx` + `PlanEditor.tsx`: the team's screen.
  - The plan editor autosaves 0.6 s after each valid change. It keeps a localStorage draft (`plan-draft-<game>-<round>`), retries failed saves every 2 s, and saves immediately on tab hide and in the last 4 s of the timer.
  - "Plan saved. Ready to lock." banner, then the "We're done, OK to lock" button sets `ready_at`.
- `app/screen/[code]/ScreenClient.tsx`: big screen (`/screen/<code>?key=<screen_key>`).
- `app/admin/(console)/*`: control room (Overview, Live control, Leaderboards, Games, Game data, Teams, Students, Results & money, Settings incl. "Reset everything", Audit log, Database).
  - Admin actions are in `actions/admin.ts`, wrapped by `run()` from `components/admin/kit.tsx`, which toasts errors.
  - `askReason()` (async) asks for an audit reason via the in-app prompt.
- `components/dialogs.tsx`: `confirmBox`, `promptBox`, `notify`, with `<DialogHost/>` mounted in `app/layout.tsx`. **Don't use window.confirm/prompt/alert.**
- `lib/game.ts`: game engine (state, rounds, scoring writes, reveal, standings, touchGame, logAdmin). `lib/view.ts`: `buildPublicView` (what each audience may see). `lib/rules.ts`: plan validation/cost.
- `tests/`: vitest specs for scoring/rules/default nights (run them where vitest works).

## Current state of the live system

- The DB has **no games** right now (the organiser deleted the test game). Create one in Admin → Games; it gets the 10 default nights automatically.
- `app_settings.registration_open` is **false**. Turn it on in Admin → Overview before teams register. Resume works while it's closed.

## Open items / ideas (not done)

1. **Marketing cap: done (₹0–20).** Rationale: the marketing part is a Tullock contest. Best response = √(P·X) − X, where P = ⅔ × want; the symmetric equilibrium is P(n−1)/n², and spending more than P/4 (~₹18 at most with current data) never pays. Possible refinement: per-slot caps of about viewers ÷ 12 (7 PM ₹10, 8 PM ₹20, 9 PM ₹15, 10 PM ₹5); not requested.
2. On phones during deciding, the newspaper + favourites + last nights push the plan editor below the fold. Consider collapsing `PastNights` by default while deciding.
3. The reveal on phones is very long (24 genre cards, mostly "switched off"). Collapse empty genres to one line.
4. Optional per-slot "≈ viewers if alone / shared by 2" hint based on the favourites baseline (without revealing real shares).
5. Deleting a game leaves its bot teams ("Bot XXXXX") in `teams`. Delete them with the game.
6. `admin_log.game_id` is null on recent entries (e.g. create_game, set_game_status, create_bot_teams). Pass the game id so the log can be filtered.
7. "Selected game" (admin sidebar) versus per-card actions on the Games page can confuse organisers when several games exist.
8. A "30 seconds left" flash on the big screen and team screens.
9. Security trade-off: resume uses the leader's roll number, which is visible in the student search. Mitigated by hiding resume at the unlisted `/resume` URL (obscurity only: anyone who learns the URL can use it). A stronger option is a 4-digit PIN set at registration.
10. The student search (`searchStudents`) is open to anyone with the site URL. Proposed: allow it only while registration is open and mask most of the roll number.

## Conventions

- Keep scoring and validation pure and server-authoritative. Never trust client numbers.
- Anything secret (shares before the reveal, default-nights data, service key) must stay server-only. Check `.next/static` for leaks after changes (e.g. grep for an event headline).
- Every admin mutation must go through `act()` + `logAdmin()` so screens update and the audit log is complete.
- Destructive DB operations: target exact ids only. Never broad deletes without the owner's explicit request.
- After changes: `npx tsc --noEmit`, `npx eslint .`, `npm run build` (check the exit code), then commit/push only when the owner asks.
