-- Business Simulation Game: teams of 1-2, leader-only registration, 3-minute decide timer.

-- teams of 1 or 2; clearer "already in a team" message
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
  if array_length(v_all, 1) is null or array_length(v_all, 1) > 2 then
    raise exception 'A team has 1 or 2 players.' using errcode = 'P0001';
  end if;
  if (select count(distinct x) from unnest(v_all) x) <> array_length(v_all, 1) then
    raise exception 'You picked the same person twice.' using errcode = 'P0001';
  end if;

  -- lock the student rows so two registrations can't grab the same person
  perform 1 from students where id = any(v_all) for update;
  if (select count(*) from students where id = any(v_all)) <> array_length(v_all, 1) then
    raise exception 'One of the students was not found.' using errcode = 'P0001';
  end if;

  select s.name, s.roll_no, t.name as team, coalesce(c.name, 'an organiser') as leader into v_taken
  from team_members m join students s on s.id = m.student_id join teams t on t.id = m.team_id
  left join students c on c.id = t.created_by_student_id
  where m.student_id = any(v_all) limit 1;
  if found then
    raise exception '% (%) is already part of % created by %.', v_taken.name, v_taken.roll_no, v_taken.team, v_taken.leader using errcode = 'P0001';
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

-- search also returns who created each team, so members see "already part of X created by Y"
drop function if exists search_students(text);
create or replace function search_students(q text)
returns table (id uuid, name text, roll_no text, batch int, team_name text, team_leader text)
language sql stable
set search_path = public
as $$
  with term as (select btrim(q) as t)
  select s.id, s.name, s.roll_no, s.batch, tm.name as team_name, coalesce(c.name, case when tm.id is not null then 'an organiser' end) as team_leader
  from students s
  cross join term
  left join team_members m on m.student_id = s.id
  left join teams tm on tm.id = m.team_id
  left join students c on c.id = tm.created_by_student_id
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

-- 3-minute decide step by default
alter table games alter column decide_seconds set default 180;
update app_settings set default_rules = jsonb_set(default_rules, '{decide_seconds}', '180') where id = 1;

do $$
declare f text;
begin
  foreach f in array array['search_students(text)', 'register_team(text,text,uuid,uuid[],boolean)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
end $$;
