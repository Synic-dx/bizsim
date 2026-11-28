-- Business Simulation Game: database functions
-- Every function is callable only by the service role (the Next.js server).

-- ───────────────────────────── student search ─────────────────────────────
create or replace function search_students(q text)
returns table (id uuid, name text, roll_no text, batch int, team_name text)
language sql stable
set search_path = public
as $$
  with term as (select btrim(q) as t)
  select s.id, s.name, s.roll_no, s.batch, tm.name as team_name
  from students s
  cross join term
  left join team_members m on m.student_id = s.id
  left join teams tm on tm.id = m.team_id
  where length(term.t) >= 2
    and (s.name ilike '%' || term.t || '%' or upper(s.roll_no) like upper(term.t) || '%')
  order by
    case
      when upper(s.roll_no) = upper(term.t) then 0
      when s.name ilike term.t || '%' then 1
      when upper(s.roll_no) like upper(term.t) || '%' then 2
      else 3
    end,
    s.name
  limit 8;
$$;

-- ───────────────────────────── registration ─────────────────────────────
create or replace function register_team(
  p_name text,
  p_passcode text,
  p_creator uuid,
  p_members uuid[] default '{}',
  p_force boolean default false
) returns uuid
language plpgsql
set search_path = public, extensions
as $$
declare
  v_team uuid;
  v_all uuid[];
  v_sid uuid;
  v_taken record;
begin
  if not p_force and not coalesce((select registration_open from app_settings where id = 1), false) then
    raise exception 'Registration is closed right now.' using errcode = 'P0001';
  end if;

  if p_name is null or btrim(p_name) !~ '^[A-Za-z0-9 _-]{3,24}$' then
    raise exception 'Team name must be 3 to 24 characters: letters, numbers, spaces, - and _ only.' using errcode = 'P0001';
  end if;

  if p_passcode is null or length(p_passcode) < 6 or length(p_passcode) > 20 then
    raise exception 'Passcode must be 6 to 20 characters.' using errcode = 'P0001';
  end if;

  v_all := array_remove(array_prepend(p_creator, coalesce(p_members, '{}')), null);
  if array_length(v_all, 1) is null or array_length(v_all, 1) > 3 then
    raise exception 'A team has 1 to 3 students.' using errcode = 'P0001';
  end if;
  if (select count(distinct x) from unnest(v_all) x) <> array_length(v_all, 1) then
    raise exception 'You picked the same person twice.' using errcode = 'P0001';
  end if;

  -- lock the student rows so two registrations can't grab the same person
  perform 1 from students where id = any(v_all) for update;
  if (select count(*) from students where id = any(v_all)) <> array_length(v_all, 1) then
    raise exception 'One of the students was not found.' using errcode = 'P0001';
  end if;

  select s.name, s.roll_no, t.name as team into v_taken
  from team_members m join students s on s.id = m.student_id join teams t on t.id = m.team_id
  where m.student_id = any(v_all) limit 1;
  if found then
    raise exception '% (%) just joined team %, pick someone else.', v_taken.name, v_taken.roll_no, v_taken.team using errcode = 'P0001';
  end if;

  if exists (select 1 from teams where name_key = lower(regexp_replace(btrim(p_name), '\s+', ' ', 'g'))) then
    raise exception 'That team name is taken.' using errcode = 'P0001';
  end if;

  insert into teams (name, passcode_hash, created_by_student_id)
  values (regexp_replace(btrim(p_name), '\s+', ' ', 'g'), crypt(p_passcode, gen_salt('bf')), p_creator)
  returning id into v_team;

  foreach v_sid in array v_all loop
    insert into team_members (team_id, student_id, is_creator) values (v_team, v_sid, v_sid = p_creator);
  end loop;

  return v_team;
end;
$$;

-- ───────────────────────────── login ─────────────────────────────
create or replace function login_team(p_name text, p_passcode text)
returns jsonb
language plpgsql
set search_path = public, extensions
as $$
declare
  t teams%rowtype;
begin
  select * into t from teams
  where name_key = lower(regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g'))
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Wrong team name or passcode.');
  end if;

  if t.locked_until is not null and t.locked_until > now() then
    return jsonb_build_object('ok', false, 'error',
      'Too many wrong attempts. Try again in ' || ceil(extract(epoch from (t.locked_until - now())) / 60)::int || ' min.');
  end if;

  if t.passcode_hash = crypt(coalesce(p_passcode, ''), t.passcode_hash) then
    update teams set failed_logins = 0, locked_until = null where id = t.id;
    if not t.is_active then
      return jsonb_build_object('ok', false, 'error', 'This team has been deactivated. Ask an admin.');
    end if;
    return jsonb_build_object('ok', true, 'team_id', t.id);
  end if;

  if t.failed_logins + 1 >= 5 then
    update teams set failed_logins = 0, locked_until = now() + interval '10 minutes' where id = t.id;
    return jsonb_build_object('ok', false, 'error', 'Too many wrong attempts. Login is locked for 10 minutes.');
  end if;

  update teams set failed_logins = failed_logins + 1 where id = t.id;
  return jsonb_build_object('ok', false, 'error', 'Wrong team name or passcode.');
end;
$$;

create or replace function set_team_passcode(p_team uuid, p_passcode text)
returns void
language plpgsql
set search_path = public, extensions
as $$
begin
  if p_passcode is null or length(p_passcode) < 6 or length(p_passcode) > 20 then
    raise exception 'Passcode must be 6 to 20 characters.' using errcode = 'P0001';
  end if;
  update teams set passcode_hash = crypt(p_passcode, gen_salt('bf')), failed_logins = 0, locked_until = null
  where id = p_team;
end;
$$;

-- ───────────────────────────── plan save (atomic) ─────────────────────────────
-- p_slots: [{"slot":"7PM","genre":"NEWS","marketing":4}, ...]
-- p_force: admin edit, skips the phase/timer check
create or replace function save_plan(
  p_game uuid, p_team uuid, p_round uuid, p_slots jsonb,
  p_attack_team uuid, p_attack_slot text, p_force boolean default false
) returns int
language plpgsql
set search_path = public
as $$
declare
  gs game_state%rowtype;
  v_version int;
  s jsonb;
begin
  if not p_force then
    select * into gs from game_state where game_id = p_game for share;
    if not found or gs.phase <> 'deciding' or gs.current_round_id is distinct from p_round then
      raise exception 'Plans are locked right now.' using errcode = 'P0001';
    end if;
    if gs.timer_ends_at is not null and now() > gs.timer_ends_at + interval '2 seconds' then
      raise exception 'Time is up. Your last saved plan counts.' using errcode = 'P0001';
    end if;
  end if;

  insert into plans (game_id, team_id, round_id, attack_team_id, attack_slot, version, updated_at)
  values (p_game, p_team, p_round, p_attack_team, p_attack_slot, 1, now())
  on conflict (team_id, round_id) do update
    set attack_team_id = excluded.attack_team_id,
        attack_slot = excluded.attack_slot,
        version = plans.version + 1,
        updated_at = now()
  returning version into v_version;

  for s in select * from jsonb_array_elements(p_slots) loop
    insert into plan_slots (game_id, team_id, round_id, slot_code, genre_code, marketing)
    values (p_game, p_team, p_round, s->>'slot', nullif(s->>'genre', ''), coalesce((s->>'marketing')::int, 0))
    on conflict (team_id, round_id, slot_code) do update
      set genre_code = excluded.genre_code, marketing = excluded.marketing;
  end loop;

  return v_version;
end;
$$;

-- ───────────────────────────── scoring write (atomic) ─────────────────────────────
-- Replaces a round's results and its scored ledger rows in one transaction.
create or replace function apply_round_scoring(p_round uuid, p_results jsonb, p_ledger jsonb)
returns void
language plpgsql
set search_path = public
as $$
begin
  delete from slot_results where round_id = p_round;
  delete from ledger where round_id = p_round and kind in ('show_cost','marketing','attack','revenue');

  insert into slot_results (game_id, round_id, team_id, slot_code, genre_code, want_viewers,
    viewers_before_attack, attacked, attacked_by, viewers, revenue, show_cost, marketing, profit)
  select (r->>'game_id')::uuid, p_round, (r->>'team_id')::uuid, r->>'slot_code', nullif(r->>'genre_code', ''),
    (r->>'want_viewers')::numeric, (r->>'viewers_before_attack')::numeric, (r->>'attacked')::boolean,
    coalesce(array(select jsonb_array_elements_text(r->'attacked_by'))::uuid[], '{}'),
    (r->>'viewers')::numeric, (r->>'revenue')::numeric, (r->>'show_cost')::numeric,
    (r->>'marketing')::numeric, (r->>'profit')::numeric
  from jsonb_array_elements(p_results) r;

  insert into ledger (game_id, team_id, round_id, round_no, kind, amount, note)
  select (l->>'game_id')::uuid, (l->>'team_id')::uuid, p_round, (l->>'round_no')::int, l->>'kind',
    (l->>'amount')::numeric, l->>'note'
  from jsonb_array_elements(p_ledger) l;
end;
$$;

-- ───────────────────────────── admin: raw SQL console ─────────────────────────────
-- Full power for admins. Only the service role may call this; the server
-- only calls it after checking the signed admin cookie.
create or replace function admin_sql(q text)
returns jsonb
language plpgsql
set search_path = public, extensions
as $$
declare
  r jsonb;
  n bigint;
begin
  if q ~* '^\s*(select|with|table|values|explain)\s' then
    execute format('select coalesce(jsonb_agg(t), ''[]''::jsonb) from (%s) t', q) into r;
    return jsonb_build_object('rows', r);
  end if;
  execute q;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', true, 'row_count', n);
end;
$$;

-- ───────────────────────────── lock it down ─────────────────────────────
do $$
declare f text;
begin
  foreach f in array array[
    'search_students(text)',
    'register_team(text,text,uuid,uuid[],boolean)',
    'login_team(text,text)',
    'set_team_passcode(uuid,text)',
    'save_plan(uuid,uuid,uuid,jsonb,uuid,text,boolean)',
    'apply_round_scoring(uuid,jsonb,jsonb)',
    'admin_sql(text)'
  ] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
