-- Resume as team leader: team name + the leader's roll number (no passcode).
-- Same lockout as login_team: 5 wrong tries locks the team's sign-in for 10 minutes.
create or replace function public.resume_team(p_name text, p_roll text)
returns jsonb
language plpgsql
set search_path to 'public', 'extensions'
as $$
declare
  t teams%rowtype;
  ok boolean;
begin
  select * into t from teams
  where name_key = lower(regexp_replace(btrim(coalesce(p_name, '')), '\s+', ' ', 'g'))
  for update;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'No team with that name. Check the spelling.');
  end if;

  if t.locked_until is not null and t.locked_until > now() then
    return jsonb_build_object('ok', false, 'error',
      'Too many wrong attempts. Try again in ' || ceil(extract(epoch from (t.locked_until - now())) / 60)::int || ' min.');
  end if;

  select exists (
    select 1 from team_members m join students s on s.id = m.student_id
    where m.team_id = t.id and m.is_creator
      and upper(regexp_replace(s.roll_no, '\s', '', 'g')) = upper(regexp_replace(coalesce(p_roll, ''), '\s', '', 'g'))
  ) into ok;

  if ok then
    update teams set failed_logins = 0, locked_until = null where id = t.id;
    if not t.is_active then
      return jsonb_build_object('ok', false, 'error', 'This team has been deactivated. Ask an organiser.');
    end if;
    return jsonb_build_object('ok', true, 'team_id', t.id, 'name', t.name);
  end if;

  if t.failed_logins + 1 >= 5 then
    update teams set failed_logins = 0, locked_until = now() + interval '10 minutes' where id = t.id;
    return jsonb_build_object('ok', false, 'error', 'Too many wrong attempts. Sign-in is locked for 10 minutes.');
  end if;

  update teams set failed_logins = failed_logins + 1 where id = t.id;
  return jsonb_build_object('ok', false, 'error', 'That roll number is not this team''s leader.');
end;
$$;

revoke all on function public.resume_team(text, text) from public, anon, authenticated;
