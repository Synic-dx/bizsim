# Business Simulation Game

Analytica × Appl-i × 180DC × Econom-i

Web app for **Final Round**: teams run a TV channel for 6 nights, pick shows, spend on marketing, and attack rivals. Most cash after Round 6 wins.

Next.js 15 (App Router) · Tailwind v4 · Supabase Postgres + Realtime · Auth.js (NextAuth v5) · Vitest.

## Setup

1. **Supabase**: create a project (Mumbai region). In the SQL editor, run these in order:
   - `supabase/migrations/001_schema.sql`
   - `supabase/migrations/002_functions.sql`
   - `supabase/migrations/003_seed.sql`
   - `supabase/migrations/004_student_email.sql`
   - (optional, test only) `supabase/demo_students.sql`
2. **Students**: import the real list into `students` (columns `roll_no,name,batch,email`). Use Supabase Table Editor → Import CSV, or Admin → Students → Import CSV.
3. **Env**: copy `.env.example` to `.env.local` and fill it in. Set the same variables in Vercel.
4. `npm install` then `npm run dev`.

## Scripts

| Command | What |
| --- | --- |
| `npm run dev` | Local dev server |
| `npm test` | Scoring and rules unit tests (every worked example from the rules doc) |
| `npm run build` | Production build |

## Routes

| Route | Who |
| --- | --- |
| `/register`, `/login`, `/join`, `/play` | Teams (mobile-first) |
| `/leaderboard`, `/teams` | Public |
| `/screen/<CODE>?key=…` | Projector. The link is on Admin → Games |
| `/admin` | Admin console: overview, live control, games, game data, teams, students, results and money, settings, audit log, raw database and SQL |

## How it works

- **Auth is Auth.js (NextAuth v5)** with two credentials providers in `auth.ts`: `team` (team name + passcode, checked by the `login_team` database function, which also does the 5-strike lockout) and `admin` (the `ADMIN_PASSWORD` env var). Sessions are signed JWT cookies: teams 30 days (no team login; the leader registers on the laptop the team plays from), admins 8 h. One session per browser.

- **All writes go through server actions.** They use the service role key. The browser only holds a read-only Realtime subscription to `game_state`. Polling takes over if Realtime drops.
- **Cash is never stored.** It is always the sum of `ledger` rows. Revenue only counts once a round is published. Practice money is wiped when Round 1 starts.
- **Scoring** is a pure function (`lib/scoring.ts`). It is written to the database in one transaction (`apply_round_scoring`), runs exactly once per lock, and can be re-run from admin.
- **Admin has full power.** Admins can force any phase, edit any plan at any time, edit ratings after they're shown, adjust cash, delete ledger rows, edit any table row, and run raw SQL. Every write asks for a reason and lands in `admin_log`.
