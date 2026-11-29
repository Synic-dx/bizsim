-- Business Simulation Game: teams can "lock in" their plan during the decide step.
alter table plans add column if not exists ready_at timestamptz;

-- save_plan now refuses edits from a team that has locked in (admins pass p_force).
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
    if exists (select 1 from plans where team_id = p_team and round_id = p_round and ready_at is not null) then
      raise exception 'Your team has locked in. Unlock to edit.' using errcode = 'P0001';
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

revoke all on function save_plan(uuid,uuid,uuid,jsonb,uuid,text,boolean) from public, anon, authenticated;
grant execute on function save_plan(uuid,uuid,uuid,jsonb,uuid,text,boolean) to service_role;
