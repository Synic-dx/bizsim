"use server";

import { db, must } from "@/lib/supabase";
import { getTeamId, signInLeader, signInTeam } from "@/lib/session";
import { getGameByCode, getLiveGame, getState, standings, attackLog, getGameTeams, touchGame, writeStartRows } from "@/lib/game";

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };
const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : String(e) });

export interface StudentHit { id: string; name: string; roll_no: string; batch: number; team_name: string | null; team_leader?: string | null }

export async function searchStudents(q: string): Promise<StudentHit[]> {
  if (!q || q.trim().length < 2) return [];
  const { data } = await db().rpc("search_students", { q: q.trim().slice(0, 40) });
  return (data ?? []) as StudentHit[];
}

export async function checkTeamName(name: string): Promise<"available" | "taken" | "invalid"> {
  const clean = name.trim().replace(/\s+/g, " ");
  if (!/^[A-Za-z0-9 _-]{3,24}$/.test(clean)) return "invalid";
  const { data } = await db().from("teams").select("id").eq("name_key", clean.toLowerCase()).maybeSingle();
  return data ? "taken" : "available";
}

export async function registrationOpen(): Promise<boolean> {
  const { data } = await db().from("app_settings").select("registration_open").eq("id", 1).maybeSingle();
  return !!data?.registration_open;
}

/** Random hidden passcode: teams never type it; it only backs the session and admin login links. */
function hiddenPasscode() {
  const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => alphabet[b % alphabet.length]).join("");
}

export async function registerTeam(input: { name: string; creatorId: string; memberIds: string[] }): Promise<Result<{ teamId: string; name: string; members: StudentHit[] }>> {
  try {
    const passcode = hiddenPasscode();
    const { data, error } = await db().rpc("register_team", {
      p_name: input.name,
      p_passcode: passcode,
      p_creator: input.creatorId,
      p_members: input.memberIds.filter(Boolean),
    });
    if (error) return { ok: false, error: error.message };
    const teamId = data as string;
    const team = must(await db().from("teams").select("name").eq("id", teamId).single()) as { name: string };
    const members = (must(
      await db().from("team_members").select("students(id, name, roll_no, batch)").eq("team_id", teamId),
    ) ?? []) as unknown as { students: StudentHit }[];
    // log the new team straight in through Auth.js
    const loginErr = await signInTeam(team.name, passcode);
    if (loginErr) return { ok: false, error: `Team registered, but logging in failed: ${loginErr}` };
    return { ok: true, data: { teamId, name: team.name, members: members.map((m) => ({ ...m.students, team_name: team.name })) } };
  } catch (e) {
    return fail(e);
  }
}

/** Used by organiser login links (/resume): signs this laptop in as the team. */
export async function login(name: string, passcode: string): Promise<Result<{ next: "/play" }>> {
  try {
    const err = await signInTeam(name, passcode);
    if (err) return { ok: false, error: err };
    return { ok: true, data: { next: "/play" } };
  } catch (e) {
    return fail(e);
  }
}

/** Resume as team leader on this laptop. If the team is already in a game, /play continues it (no code needed). */
export async function resumeAsLeader(name: string, roll: string): Promise<Result<{ next: "/play" }>> {
  try {
    const err = await signInLeader(name, roll);
    if (err) return { ok: false, error: err };
    return { ok: true, data: { next: "/play" } };
  } catch (e) {
    return fail(e);
  }
}

export async function previewGame(code: string): Promise<Result<{ name: string }>> {
  const clean = code.trim().toUpperCase();
  if (clean.length !== 6) return { ok: false, error: "Game codes are 6 characters." };
  const live = await getLiveGame();
  const g = await getGameByCode(clean);
  if (!g) return { ok: false, error: live ? "No game with that code." : "No game is open right now, check with the host." };
  if (g.status === "draft") return { ok: false, error: "No game is open right now, check with the host." };
  if (g.status === "running") return { ok: false, error: "This game has already started, ask an admin." };
  if (g.status === "finished") return { ok: false, error: "That game has finished." };
  return { ok: true, data: { name: g.name } };
}

export async function joinGame(code: string): Promise<Result<{ name: string }>> {
  try {
    const teamId = await getTeamId();
    if (!teamId) return { ok: false, error: "Register your team on this laptop first." };
    const p = await previewGame(code);
    if (!p.ok) return p;
    const g = (await getGameByCode(code))!;
    const { data: already } = await db().from("game_teams").select("team_id").eq("game_id", g.id).eq("team_id", teamId).maybeSingle();
    if (!already) must(await db().from("game_teams").insert({ game_id: g.id, team_id: teamId }));
    await writeStartRows(g, [teamId]);
    await touchGame(g.id); // lobby + big screen show the new team at once
    return { ok: true, data: { name: g.name } };
  } catch (e) {
    return fail(e);
  }
}

export async function publicTeams() {
  const rows = (must(
    await db()
      .from("teams")
      .select("id, name, created_at, is_active, created_by_student_id, team_members(is_creator, students(name, roll_no, batch))")
      .order("created_at"),
  ) ?? []) as unknown as {
    id: string; name: string; created_at: string; is_active: boolean;
    team_members: { is_creator: boolean; students: { name: string; roll_no: string; batch: number } }[];
  }[];
  return rows.map((t) => ({
    id: t.id,
    name: t.name,
    created_at: t.created_at,
    active: t.is_active,
    creator: t.team_members.find((m) => m.is_creator)?.students ?? null,
    members: t.team_members.map((m) => ({ ...m.students, creator: m.is_creator })),
  }));
}

export async function publicLeaderboard() {
  const g = await getLiveGame()
    ?? ((await db().from("games").select("*").eq("status", "finished").order("finished_at", { ascending: false }).limit(1)).data?.[0] ?? null);
  if (!g) return null;
  const teams = await getGameTeams(g.id);
  const [stand, attacks, state] = await Promise.all([standings(g, teams), attackLog(g.id, teams), getState(g.id)]);
  return { game: { id: g.id, name: g.name, status: g.status }, phase: state.phase, round: state.round_no, standings: stand, attacks };
}
