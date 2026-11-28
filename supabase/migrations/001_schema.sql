-- Business Simulation Game: schema
-- Run in order: 001_schema.sql, 002_functions.sql, 003_seed.sql

create extension if not exists pgcrypto with schema extensions;

-- ───────────────────────────── reference data ─────────────────────────────

create table if not exists genres (
  code text primary key,
  name text not null,
  sort_order int not null
);

create table if not exists slots (
  code text primary key,
  sort_order int not null,
  default_viewers numeric(8,1) not null,
  default_cost numeric(8,1) not null
);

-- ───────────────────────────── people & teams ─────────────────────────────

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  roll_no text not null unique,
  name text not null,
  batch int not null check (batch between 2000 and 2100),
  created_at timestamptz not null default now()
);
create index if not exists students_name_lower on students (lower(name));

create table if not exists teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (name ~ '^[A-Za-z0-9 _-]{3,24}$'),
  name_key text generated always as
    (lower(regexp_replace(btrim(name), '\s+', ' ', 'g'))) stored unique,
  passcode_hash text not null,
  created_by_student_id uuid references students(id) on delete set null,
  failed_logins int not null default 0,
  locked_until timestamptz,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists team_members (
  team_id uuid not null references teams(id) on delete cascade,
  student_id uuid not null unique references students(id) on delete cascade,
  is_creator boolean not null default false,
  primary key (team_id, student_id)
);

-- ───────────────────────────── settings & games ─────────────────────────────

create table if not exists app_settings (
  id int primary key default 1 check (id = 1),
  registration_open boolean not null default true,
  default_rules jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists games (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  status text not null default 'draft'
    check (status in ('draft','open','running','finished')),
  start_cash numeric(8,1) not null default 200,
  marketing_cap int not null default 40,
  attack_cost numeric(8,1) not null default 12,
  min_real_shows int not null default 2,
  decide_seconds int not null default 480,
  slot_config jsonb not null default
    '{"7PM":{"viewers":120,"cost":8},"8PM":{"viewers":240,"cost":30},"9PM":{"viewers":180,"cost":20},"10PM":{"viewers":60,"cost":3}}'::jsonb,
  screen_key text not null default encode(extensions.gen_random_bytes(12), 'hex'),
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);

-- at most ONE game can be open or running: no parallel games
create unique index if not exists one_live_game on games ((true))
  where status in ('open','running');

create table if not exists game_teams (
  game_id uuid not null references games(id) on delete cascade,
  team_id uuid not null references teams(id) on delete cascade,
  joined_at timestamptz not null default now(),
  added_by_admin boolean not null default false,
  last_seen timestamptz,
  primary key (game_id, team_id)
);

-- ───────────────────────────── rounds & ratings ─────────────────────────────

create table if not exists rounds (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references games(id) on delete cascade,
  round_no int not null check (round_no between 0 and 6),
  headline text not null default '',
  spike_genre text references genres(code),
  ratings_shown_at timestamptz,
  locked_at timestamptz,
  published_at timestamptz,
  unique (game_id, round_no)
);

create table if not exists ratings (
  round_id uuid not null references rounds(id) on delete cascade,
  slot_code text not null references slots(code),
  genre_code text not null references genres(code),
  pct int not null check (pct between 0 and 100 and pct % 5 = 0),
  primary key (round_id, slot_code, genre_code)
);

create table if not exists game_state (
  game_id uuid primary key references games(id) on delete cascade,
  phase text not null default 'lobby'
    check (phase in ('lobby','ratings','deciding','locked','revealing','results','halftime','finished')),
  round_no int,
  current_round_id uuid references rounds(id) on delete set null,
  timer_ends_at timestamptz,
  timer_paused_left int,
  timer_extended boolean not null default false,
  reveal_slot int not null default 0,
  updated_at timestamptz not null default now()
);

-- ───────────────────────────── plans & results ─────────────────────────────

create table if not exists plans (
  game_id uuid not null references games(id) on delete cascade,
  team_id uuid not null references teams(id) on delete cascade,
  round_id uuid not null references rounds(id) on delete cascade,
  attack_team_id uuid references teams(id) on delete set null,
  attack_slot text references slots(code),
  version int not null default 1,
  updated_at timestamptz not null default now(),
  primary key (team_id, round_id)
);

create table if not exists plan_slots (
  game_id uuid not null references games(id) on delete cascade,
  team_id uuid not null references teams(id) on delete cascade,
  round_id uuid not null references rounds(id) on delete cascade,
  slot_code text not null references slots(code),
  genre_code text references genres(code), -- null = Rerun
  marketing int not null default 0 check (marketing between 0 and 1000),
  check (genre_code is not null or marketing = 0), -- no marketing on Reruns
  primary key (team_id, round_id, slot_code)
);

create table if not exists slot_results (
  game_id uuid not null references games(id) on delete cascade,
  round_id uuid not null references rounds(id) on delete cascade,
  team_id uuid not null references teams(id) on delete cascade,
  slot_code text not null references slots(code),
  genre_code text references genres(code),
  want_viewers numeric(8,1) not null default 0,
  viewers_before_attack numeric(8,1) not null default 0,
  attacked boolean not null default false,
  attacked_by uuid[] not null default '{}',
  viewers numeric(8,1) not null default 0,
  revenue numeric(8,1) not null default 0,
  show_cost numeric(8,1) not null default 0,
  marketing numeric(8,1) not null default 0,
  profit numeric(8,1) not null default 0,
  primary key (round_id, team_id, slot_code)
);

create table if not exists ledger (
  id bigint generated always as identity primary key,
  game_id uuid not null references games(id) on delete cascade,
  team_id uuid not null references teams(id) on delete cascade,
  round_id uuid references rounds(id) on delete cascade,
  round_no int,
  kind text not null check (kind in ('start','show_cost','marketing','attack','revenue','admin_fix')),
  amount numeric(8,1) not null,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists ledger_game_team on ledger (game_id, team_id);

create table if not exists admin_log (
  id bigint generated always as identity primary key,
  game_id uuid references games(id) on delete set null,
  action text not null,
  target text,
  before jsonb,
  after jsonb,
  reason text,
  created_at timestamptz not null default now()
);

-- ───────────────────────────── security ─────────────────────────────
-- The browser never talks to these tables directly; the server uses the
-- service role key (which bypasses RLS). The only exception is a read-only
-- Realtime subscription to game_state, which holds nothing secret.

alter table genres enable row level security;
alter table slots enable row level security;
alter table students enable row level security;
alter table teams enable row level security;
alter table team_members enable row level security;
alter table app_settings enable row level security;
alter table games enable row level security;
alter table game_teams enable row level security;
alter table rounds enable row level security;
alter table ratings enable row level security;
alter table game_state enable row level security;
alter table plans enable row level security;
alter table plan_slots enable row level security;
alter table slot_results enable row level security;
alter table ledger enable row level security;
alter table admin_log enable row level security;

drop policy if exists "game_state is public" on game_state;
create policy "game_state is public" on game_state for select to anon, authenticated using (true);

do $$ begin
  alter publication supabase_realtime add table game_state;
exception when others then null; end $$;
