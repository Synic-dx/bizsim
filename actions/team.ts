"use server";

import { db, must } from "@/lib/supabase";
import { getTeamId } from "@/lib/session";
import { computeCash, getGameTeams, getLiveGame, getState, loadPlans, rulesOf, touchGame, writeStartRows, type GameRow } from "@/lib/game";
import { buildPublicView, type PublicView } from "@/lib/view";
import { validatePlan, type PlanDraft } from "@/lib/rules";
import { SLOT_CODES, type GenreCode, type SlotCode } from "@/lib/constants";
import type { Result } from "./public";

export interface MyResults {
  round_no: number;
  rows: { slot: SlotCode; genre: GenreCode | null; viewers: number; before: number; revenue: number; show_cost: number; marketing: number; profit: number; attacked: boolean; attackedBy: string[] }[];
  attackCost: number;
  total: number;
}

export type MyPlan = PlanDraft & { version: number; updated_at: string; ready: boolean };

export interface MyState {
  team: { id: string; name: string; members: { name: string; roll_no: string }[] };
  joined: boolean;
  /** why the team isn't in a game yet */
  waiting?: "no_game" | "started" | "inactive";
  view: PublicView | null;
  me: {
    channel: number;
    cash: number;
    plan: MyPlan | null;
    results: MyResults | null;
    history: { round_no: number; total: number }[];
    rank: number | null;
  } | null;
}

async function lastSeen(gameId: string, teamId: string) {
  await db().from("game_teams").update({ last_seen: new Date().toISOString() }).eq("game_id", gameId).eq("team_id", teamId);
}

export async function getMyState(): Promise<Result<MyState>> {
  try {
    const teamId = await getTeamId();
    if (!teamId) return { ok: false, error: "LOGGED_OUT" };
    const [teamRes, game] = await Promise.all([
      db().from("teams").select("id, name, is_active, team_members(students(name, roll_no))").eq("id", teamId).maybeSingle(),
      getLiveGame(),
    ]);
    const teamRow = teamRes.data as unknown as
      | { id: string; name: string; is_active: boolean; team_members: { students: { name: string; roll_no: string } }[] }
      | null;
    if (!teamRow) return { ok: false, error: "LOGGED_OUT" };
    const team = { id: teamRow.id, name: teamRow.name, members: teamRow.team_members.map((m) => m.students) };

    if (!game) return { ok: true, data: { team, joined: false, waiting: "no_game", view: null, me: null } };
    const { data: gt } = await db().from("game_teams").select("team_id").eq("game_id", game.id).eq("team_id", teamId).maybeSingle();
    if (!gt) {
      // Registered laptops join the open game automatically (no game code needed).
      if (game.status !== "open") return { ok: true, data: { team, joined: false, waiting: "started", view: null, me: null } };
      if (!teamRow.is_active) return { ok: true, data: { team, joined: false, waiting: "inactive", view: null, me: null } };
      const { error } = await db().from("game_teams").insert({ game_id: game.id, team_id: teamId });
      if (error && !/duplicate/i.test(error.message)) throw new Error(error.message);
      await writeStartRows(game, [teamId]);
      await touchGame(game.id);
    }

    const [{ view, state, teams, round }] = await Promise.all([buildPublicView(game), lastSeen(game.id, teamId)]);
    const showResults = !!round && (state.phase === "results" || state.phase === "halftime" || state.phase === "finished");
    const [cashOf, plans, results] = await Promise.all([
      computeCash(game),
      round ? loadPlans(round.id) : Promise.resolve(null),
      showResults ? myResults(game, round!.id, round!.round_no, teamId, teams.map((t) => ({ id: t.id, name: t.name }))) : Promise.resolve(null),
    ]);
    const c = cashOf(teamId);
    const cash = state.round_no === 0 ? c.practice : c.spend;
    const p = plans?.get(teamId);
    const plan: MyPlan | null = p ? { slots: p.slots, attack: p.attack, version: p.version, updated_at: p.updated_at, ready: p.ready } : null;

    const me = teams.find((t) => t.id === teamId);
    const rank = view.standings?.find((s) => s.teamId === teamId)?.rank ?? null;
    const history = Object.entries(c.perRound).map(([r, total]) => ({ round_no: Number(r), total: Math.round(total * 10) / 10 })).sort((a, b) => a.round_no - b.round_no);

    return { ok: true, data: { team, joined: true, view, me: { channel: me?.channel ?? 0, cash, plan, results, history, rank } } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

async function myResults(game: GameRow, roundId: string, roundNo: number, teamId: string, teams: { id: string; name: string }[]): Promise<MyResults | null> {
  const rows = (must(await db().from("slot_results").select("*").eq("round_id", roundId).eq("team_id", teamId)) ?? []) as {
    slot_code: SlotCode; genre_code: GenreCode | null; viewers: number; viewers_before_attack: number; revenue: number; show_cost: number; marketing: number; profit: number; attacked: boolean; attacked_by: string[];
  }[];
  if (!rows.length) return null;
  const { data: plan } = await db().from("plans").select("attack_team_id").eq("round_id", roundId).eq("team_id", teamId).maybeSingle();
  const attackCost = plan?.attack_team_id ? Number(game.attack_cost) : 0;
  const name = (id: string) => teams.find((t) => t.id === id)?.name ?? "?";
  const sorted = SLOT_CODES.map((s) => rows.find((r) => r.slot_code === s)!).filter(Boolean);
  const total = Math.round((sorted.reduce((a, r) => a + Number(r.profit), 0) - attackCost) * 10) / 10;
  return {
    round_no: roundNo,
    attackCost,
    total,
    rows: sorted.map((r) => ({
      slot: r.slot_code, genre: r.genre_code, viewers: Number(r.viewers), before: Number(r.viewers_before_attack),
      revenue: Number(r.revenue), show_cost: Number(r.show_cost), marketing: Number(r.marketing), profit: Number(r.profit),
      attacked: r.attacked && !!r.genre_code, attackedBy: (r.attacked_by ?? []).map(name),
    })),
  };
}

export async function savePlan(plan: PlanDraft): Promise<Result<{ version: number }>> {
  try {
    const teamId = await getTeamId();
    if (!teamId) return { ok: false, error: "Your session expired. Log in again." };
    const game = await getLiveGame();
    if (!game) return { ok: false, error: "No game is running." };
    const { data: team } = await db().from("teams").select("is_active").eq("id", teamId).maybeSingle();
    if (!team?.is_active) return { ok: false, error: "This team is deactivated." };
    const teams = await getGameTeams(game.id);
    if (!teams.some((t) => t.id === teamId)) return { ok: false, error: "Your team isn't in this game." };

    const state = await getState(game.id);
    if (state.phase !== "deciding" || !state.current_round_id) return { ok: false, error: "Plans are locked right now." };
    if (state.timer_ends_at && Date.now() > new Date(state.timer_ends_at).getTime() + 2000)
      return { ok: false, error: "Time is up. Your last saved plan counts." };

    // sanitize shape
    const clean: PlanDraft = { slots: {} as PlanDraft["slots"], attack: null };
    for (const s of SLOT_CODES) {
      const ps = plan?.slots?.[s];
      clean.slots[s] = { genre: (ps?.genre ?? null) as GenreCode | null, marketing: Number(ps?.marketing ?? 0) };
    }
    if (plan?.attack?.teamId && plan.attack.slot) clean.attack = { teamId: String(plan.attack.teamId), slot: plan.attack.slot };

    const cashOf = await computeCash(game);
    const c = cashOf(teamId);
    const cash = state.round_no === 0 ? c.practice : c.spend;
    const err = validatePlan(clean, {
      rules: rulesOf(game),
      cash,
      myTeamId: teamId,
      validTargets: teams.filter((t) => t.is_active && t.id !== teamId).map((t) => t.id),
    });
    if (err) return { ok: false, error: err };

    const { data, error } = await db().rpc("save_plan", {
      p_game: game.id, p_team: teamId, p_round: state.current_round_id,
      p_slots: SLOT_CODES.map((s) => ({ slot: s, genre: clean.slots[s].genre ?? "", marketing: clean.slots[s].marketing })),
      p_attack_team: clean.attack?.teamId ?? null, p_attack_slot: clean.attack?.slot ?? null,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true, data: { version: data as number } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * Lock in (or unlock) the team's saved plan for the current round.
 * While locked in, save_plan refuses edits from every teammate.
 */
export async function setReady(ready: boolean): Promise<Result<{ ready: boolean }>> {
  try {
    const teamId = await getTeamId();
    if (!teamId) return { ok: false, error: "Your session expired. Log in again." };
    const game = await getLiveGame();
    if (!game) return { ok: false, error: "No game is running." };
    const state = await getState(game.id);
    if (state.phase !== "deciding" || !state.current_round_id) return { ok: false, error: "Plans are locked right now." };
    if (state.timer_ends_at && Date.now() > new Date(state.timer_ends_at).getTime() + 2000)
      return { ok: false, error: "Time is up. Your last saved plan counts." };
    const { data, error } = await db()
      .from("plans")
      .update({ ready_at: ready ? new Date().toISOString() : null, updated_at: new Date().toISOString() })
      .eq("team_id", teamId)
      .eq("round_id", state.current_round_id)
      .select("team_id");
    if (error) return { ok: false, error: error.message };
    if (!data?.length) return { ok: false, error: "Save a plan before locking in." };
    await touchGame(game.id); // admin + big screen see it at once
    return { ok: true, data: { ready } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}
