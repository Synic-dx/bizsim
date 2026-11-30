"use server";

import { cookies } from "next/headers";
import { db, must } from "@/lib/supabase";
import { endSession, isAdmin, signInAdmin } from "@/lib/session";
import {
  advance, computeCash, ensureDefaultNights, getGame, getGameTeams, getLiveGame, getRound, getRounds, getState, loadPlans, loadRatings,
  lockRound, logAdmin, makeGameCode, ratingsProblem, rulesOf, scoreAndWrite, standings, writeStartRows,
  type GameRow, type StateRow,
} from "@/lib/game";
import { buildPublicView } from "@/lib/view";
import { DEFAULT_RULES, GENRE_CODES, isPractice, PLAY_ROUNDS, ROUND_NOS, SLOT_CODES, type GenreCode, type Phase, type Ratings, type Rules, type SlotCode } from "@/lib/constants";
import { validatePlan, type PlanDraft } from "@/lib/rules";
import type { Result } from "./public";

// ───────────────────────────── plumbing ─────────────────────────────

async function requireAdmin() {
  if (!(await isAdmin())) throw new Error("Admin login required.");
}

async function act<T>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    await requireAdmin();
    return { ok: true, data: await fn() };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

function needReason(reason?: string) {
  if (!reason || reason.trim().length < 3) throw new Error("Please write a reason (it goes in the audit log).");
  return reason.trim();
}

async function gameOr404(id: string): Promise<GameRow> {
  const g = await getGame(id);
  if (!g) throw new Error("Game not found.");
  return g;
}

const SELECTED = "bz_admin_game";

// ───────────────────────────── auth ─────────────────────────────

export async function adminLogin(password: string): Promise<Result> {
  const err = await signInAdmin(password);
  if (err) return { ok: false, error: err };
  await logAdmin({ action: "admin_login" });
  return { ok: true, data: undefined };
}

export async function adminLogout() {
  await endSession();
}

// ───────────────────────────── games ─────────────────────────────

export async function listGames() {
  return act(async () => {
    const games = (must(await db().from("games").select("*").order("created_at", { ascending: false })) ?? []) as GameRow[];
    const counts = (must(await db().from("game_teams").select("game_id")) ?? []) as { game_id: string }[];
    const selected = await selectedGameId();
    return games.map((g) => ({ ...g, teams: counts.filter((c) => c.game_id === g.id).length, selected: g.id === selected }));
  });
}

async function selectedGameId(): Promise<string | null> {
  const fromCookie = (await cookies()).get(SELECTED)?.value;
  if (fromCookie) {
    const { data } = await db().from("games").select("id").eq("id", fromCookie).maybeSingle();
    if (data) return data.id;
  }
  const live = await getLiveGame();
  if (live) return live.id;
  const { data } = await db().from("games").select("id").order("created_at", { ascending: false }).limit(1);
  return data?.[0]?.id ?? null;
}

export async function selectGame(id: string) {
  return act(async () => {
    (await cookies()).set(SELECTED, id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  });
}

export async function getSelectedGame() {
  return act(async () => {
    const id = await selectedGameId();
    return id ? await getGame(id) : null;
  });
}

export async function createGame(name: string) {
  return act(async () => {
    if (!name.trim()) throw new Error("Give the game a name.");
    const { data: settings } = await db().from("app_settings").select("default_rules").eq("id", 1).maybeSingle();
    const rules = { ...DEFAULT_RULES, ...((settings?.default_rules as Partial<Rules>) ?? {}) };
    let game: GameRow | null = null;
    for (let i = 0; i < 5 && !game; i++) {
      const { data, error } = await db()
        .from("games")
        .insert({
          name: name.trim(), code: makeGameCode(), start_cash: rules.start_cash, marketing_cap: rules.marketing_cap,
          attack_cost: rules.attack_cost, min_real_shows: rules.min_real_shows, decide_seconds: rules.decide_seconds,
          slot_config: rules.slot_config,
        })
        .select("*")
        .single();
      if (error && !error.message.includes("games_code_key")) throw new Error(error.message);
      game = data as GameRow | null;
    }
    if (!game) throw new Error("Could not generate a unique code. Try again.");
    must(await db().from("game_state").insert({ game_id: game.id }));
    // every new game starts with the default ratings, ready to open and play
    await ensureDefaultNights(game.id, { onlyMissing: false });
    await logAdmin({ game_id: game.id, action: "create_game", target: game.name, after: game });
    (await cookies()).set(SELECTED, game.id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
    return game;
  });
}

export async function setGameStatus(id: string, status: GameRow["status"], reason?: string) {
  return act(async () => {
    const g = await gameOr404(id);
    if (status === "open" || status === "running") {
      const live = await getLiveGame();
      if (live && live.id !== id) throw new Error(`Finish or close '${live.name}' first.`);
    }
    const patch: Partial<GameRow> = { status };
    if (status === "running" && !g.started_at) patch.started_at = new Date().toISOString();
    if (status === "finished") patch.finished_at = new Date().toISOString();
    const { error } = await db().from("games").update(patch).eq("id", id);
    if (error) throw new Error(error.message.includes("one_live_game") ? "Finish or close the current game first." : error.message);
    if (status === "finished") must(await db().from("game_state").update({ phase: "finished", updated_at: new Date().toISOString() }).eq("game_id", id));
    await logAdmin({ game_id: id, action: "set_game_status", target: g.name, before: { status: g.status }, after: { status }, reason });
  });
}

export async function renameGame(id: string, name: string) {
  return act(async () => {
    const g = await gameOr404(id);
    must(await db().from("games").update({ name: name.trim() }).eq("id", id));
    await logAdmin({ game_id: id, action: "rename_game", before: { name: g.name }, after: { name } });
  });
}

export async function regenerateCode(id: string) {
  return act(async () => {
    const g = await gameOr404(id);
    const code = makeGameCode();
    must(await db().from("games").update({ code }).eq("id", id));
    await logAdmin({ game_id: id, action: "regenerate_code", before: { code: g.code }, after: { code } });
    return code;
  });
}

export async function regenerateScreenKey(id: string) {
  return act(async () => {
    const key = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, "0")).join("");
    must(await db().from("games").update({ screen_key: key }).eq("id", id));
    await logAdmin({ game_id: id, action: "regenerate_screen_key" });
    return key;
  });
}

export async function deleteGame(id: string, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    const g = await gameOr404(id);
    must(await db().from("games").delete().eq("id", id));
    await logAdmin({ action: "delete_game", target: g.name, before: g, reason: r });
  });
}

export async function resetGame(id: string, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    const g = await gameOr404(id);
    const rounds = await getRounds(id);
    const ids = rounds.map((x) => x.id);
    if (ids.length) {
      must(await db().from("slot_results").delete().in("round_id", ids));
      must(await db().from("plan_slots").delete().in("round_id", ids));
      must(await db().from("plans").delete().in("round_id", ids));
      must(await db().from("rounds").update({ ratings_shown_at: null, locked_at: null, published_at: null }).in("id", ids));
    }
    must(await db().from("ledger").delete().eq("game_id", id).neq("kind", "start"));
    must(await db().from("games").update({ status: g.status === "draft" ? "draft" : "open", started_at: null, finished_at: null }).eq("id", id));
    must(await db().from("game_state").upsert({ game_id: id, phase: "lobby", round_no: null, current_round_id: null, timer_ends_at: null, timer_paused_left: null, timer_extended: false, reveal_slot: 0, updated_at: new Date().toISOString() }));
    await logAdmin({ game_id: id, action: "reset_game", target: g.name, reason: r });
  });
}

// ───────────────────────────── settings ─────────────────────────────

export async function getAppSettings() {
  return act(async () => {
    const { data } = await db().from("app_settings").select("*").eq("id", 1).maybeSingle();
    return { registration_open: !!data?.registration_open, default_rules: { ...DEFAULT_RULES, ...((data?.default_rules as Partial<Rules>) ?? {}) } as Rules };
  });
}

export async function setRegistration(open: boolean) {
  return act(async () => {
    must(await db().from("app_settings").upsert({ id: 1, registration_open: open, updated_at: new Date().toISOString() }));
    await logAdmin({ action: "set_registration", after: { open } });
  });
}

function cleanRules(r: Rules): Rules {
  const n = (x: unknown, min = 0) => {
    const v = Number(x);
    if (!Number.isFinite(v) || v < min) throw new Error("Every rule value must be a number ≥ " + min);
    return v;
  };
  const slot_config = {} as Rules["slot_config"];
  for (const s of SLOT_CODES) slot_config[s] = { viewers: n(r.slot_config[s].viewers), cost: n(r.slot_config[s].cost) };
  return {
    start_cash: n(r.start_cash), marketing_cap: Math.floor(n(r.marketing_cap)), attack_cost: n(r.attack_cost),
    min_real_shows: Math.min(4, Math.floor(n(r.min_real_shows))), decide_seconds: Math.floor(n(r.decide_seconds, 10)), slot_config,
  };
}

export async function saveGameRules(id: string, rules: Rules, reason?: string) {
  return act(async () => {
    const g = await gameOr404(id);
    const clean = cleanRules(rules);
    if (g.status === "running" || g.status === "finished") needReason(reason);
    must(await db().from("games").update(clean).eq("id", id));
    if (Number(g.start_cash) !== clean.start_cash)
      must(await db().from("ledger").update({ amount: clean.start_cash }).eq("game_id", id).eq("kind", "start"));
    await logAdmin({ game_id: id, action: "save_rules", before: rulesOf(g), after: clean, reason });
  });
}

export async function saveDefaultRules(rules: Rules) {
  return act(async () => {
    const clean = cleanRules(rules);
    must(await db().from("app_settings").upsert({ id: 1, default_rules: clean, updated_at: new Date().toISOString() }));
    await logAdmin({ action: "save_default_rules", after: clean });
  });
}

// ───────────────────────────── students ─────────────────────────────

export async function listStudents(q = "", batch?: number) {
  return act(async () => {
    let query = db().from("students").select("id, roll_no, name, email, batch, created_at, team_members(teams(name))").order("roll_no").limit(500);
    if (q.trim()) { const t = q.trim().replace(/[%,()]/g, ""); query = query.or(`name.ilike.%${t}%,roll_no.ilike.${t}%`); }
    if (batch) query = query.eq("batch", batch);
    const rows = (must(await query) ?? []) as unknown as { id: string; roll_no: string; name: string; email: string | null; batch: number; team_members: { teams: { name: string } }[] }[];
    const all = (must(await db().from("students").select("batch, team_members(team_id)")) ?? []) as unknown as { batch: number; team_members: unknown[] }[];
    const perBatch: Record<number, { total: number; registered: number }> = {};
    for (const s of all) {
      perBatch[s.batch] ??= { total: 0, registered: 0 };
      perBatch[s.batch].total++;
      if (s.team_members?.length) perBatch[s.batch].registered++;
    }
    return { rows: rows.map((r) => ({ id: r.id, roll_no: r.roll_no, name: r.name, email: r.email, batch: r.batch, team: r.team_members?.[0]?.teams?.name ?? null })), perBatch, total: all.length };
  });
}

export async function upsertStudent(s: { id?: string; roll_no: string; name: string; email?: string | null; batch: number }) {
  return act(async () => {
    const row = { roll_no: s.roll_no.trim().toUpperCase(), name: s.name.trim(), email: s.email?.trim().toLowerCase() || null, batch: Number(s.batch) };
    if (!row.roll_no || !row.name) throw new Error("Roll number and name are required.");
    if (s.id) {
      const before = (await db().from("students").select("*").eq("id", s.id).single()).data;
      must(await db().from("students").update(row).eq("id", s.id));
      await logAdmin({ action: "edit_student", target: row.roll_no, before, after: row });
    } else {
      must(await db().from("students").insert(row));
      await logAdmin({ action: "add_student", target: row.roll_no, after: row });
    }
  });
}

export async function deleteStudent(id: string, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    const before = (await db().from("students").select("*").eq("id", id).single()).data;
    must(await db().from("students").delete().eq("id", id));
    await logAdmin({ action: "delete_student", target: before?.roll_no, before, reason: r });
  });
}

/** Paste CSV (roll_no,name,batch[,email]). No CSV library: the format is simple. */
export async function importStudentsCsv(csv: string) {
  return act(async () => {
    const lines = csv.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const rows: { roll_no: string; name: string; batch: number; email?: string }[] = [];
    const errors: string[] = [];
    for (const [i, line] of lines.entries()) {
      const cells = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g)?.map((c) => c.replace(/,$/, "").replace(/^"|"$/g, "").replace(/""/g, '"').trim()) ?? [];
      if (i === 0 && /roll/i.test(cells[0] ?? "")) continue; // header
      const [roll_no, name, batch, email] = cells;
      if (!roll_no || !name || !Number(batch)) { errors.push(`Line ${i + 1}: "${line}"`); continue; }
      rows.push({ roll_no: roll_no.toUpperCase(), name, batch: Number(batch), ...(email ? { email: email.toLowerCase() } : {}) });
    }
    if (rows.length) must(await db().from("students").upsert(rows, { onConflict: "roll_no" }));
    await logAdmin({ action: "import_students", after: { count: rows.length, errors: errors.length } });
    return { imported: rows.length, errors };
  });
}

export async function findDuplicateStudents() {
  return act(async () => {
    const all = (must(await db().from("students").select("id, roll_no, name, batch")) ?? []) as { id: string; roll_no: string; name: string; batch: number }[];
    const byName = new Map<string, typeof all>();
    for (const s of all) {
      const k = s.name.toLowerCase().replace(/\s+/g, " ").trim();
      byName.set(k, [...(byName.get(k) ?? []), s]);
    }
    return [...byName.values()].filter((g) => g.length > 1);
  });
}

// ───────────────────────────── teams ─────────────────────────────

export async function listTeams() {
  return act(async () => {
    const teams = (must(
      await db()
        .from("teams")
        .select("id, name, is_active, created_at, failed_logins, locked_until, team_members(is_creator, students(id, name, roll_no, batch)), game_teams(game_id, games(name, status))")
        .order("created_at"),
    ) ?? []) as unknown as {
      id: string; name: string; is_active: boolean; created_at: string; failed_logins: number; locked_until: string | null;
      team_members: { is_creator: boolean; students: { id: string; name: string; roll_no: string; batch: number } }[];
      game_teams: { game_id: string; games: { name: string; status: string } }[];
    }[];
    return teams;
  });
}

export async function createTeamManually(input: { name: string; creatorId: string; memberIds: string[] }) {
  return act(async () => {
    // hidden passcode; organisers hand out a Login link instead
    const passcode = Array.from(crypto.getRandomValues(new Uint8Array(16)), (x) => "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"[x % 54]).join("");
    const { data, error } = await db().rpc("register_team", {
      p_name: input.name, p_passcode: passcode, p_creator: input.creatorId, p_members: input.memberIds.filter(Boolean), p_force: true,
    });
    if (error) throw new Error(error.message);
    await logAdmin({ action: "create_team", target: input.name, after: input });
    return data as string;
  });
}

export async function renameTeam(teamId: string, name: string, reason?: string) {
  return act(async () => {
    const before = (await db().from("teams").select("name").eq("id", teamId).single()).data;
    const { error } = await db().from("teams").update({ name: name.trim().replace(/\s+/g, " ") }).eq("id", teamId);
    if (error) throw new Error(error.message.includes("name_key") ? "That team name is taken." : error.message);
    await logAdmin({ action: "rename_team", target: teamId, before, after: { name }, reason });
  });
}

export async function addMember(teamId: string, studentId: string, reason?: string) {
  return act(async () => {
    const { count } = await db().from("team_members").select("*", { count: "exact", head: true }).eq("team_id", teamId);
    if ((count ?? 0) >= 2) throw new Error("Teams have at most 2 players. Remove someone first.");
    const { error } = await db().from("team_members").insert({ team_id: teamId, student_id: studentId });
    if (error) throw new Error(error.message.includes("student_id") ? "That student is already in a team." : error.message);
    await logAdmin({ action: "add_member", target: teamId, after: { studentId }, reason });
  });
}

export async function removeMember(teamId: string, studentId: string, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    must(await db().from("team_members").delete().eq("team_id", teamId).eq("student_id", studentId));
    await logAdmin({ action: "remove_member", target: teamId, before: { studentId }, reason: r });
  });
}

export async function resetPasscode(teamId: string, passcode: string, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    const { error } = await db().rpc("set_team_passcode", { p_team: teamId, p_passcode: passcode });
    if (error) throw new Error(error.message);
    await logAdmin({ action: "reset_passcode", target: teamId, reason: r });
  });
}

export async function unlockTeam(teamId: string) {
  return act(async () => {
    must(await db().from("teams").update({ failed_logins: 0, locked_until: null }).eq("id", teamId));
    await logAdmin({ action: "unlock_team", target: teamId });
  });
}

export async function setTeamActive(teamId: string, active: boolean, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    must(await db().from("teams").update({ is_active: active }).eq("id", teamId));
    await logAdmin({ action: active ? "activate_team" : "deactivate_team", target: teamId, reason: r });
  });
}

export async function deleteTeam(teamId: string, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    const before = (await db().from("teams").select("*, team_members(*)").eq("id", teamId).single()).data;
    must(await db().from("teams").delete().eq("id", teamId));
    await logAdmin({ action: "delete_team", target: before?.name, before: { ...before, passcode_hash: undefined }, reason: r });
  });
}

export async function addTeamToGame(gameId: string, teamId: string, reason?: string) {
  return act(async () => {
    const g = await gameOr404(gameId);
    const { error } = await db().from("game_teams").insert({ game_id: gameId, team_id: teamId, added_by_admin: true });
    if (error && !error.message.includes("duplicate")) throw new Error(error.message);
    await writeStartRows(g, [teamId]);
    await logAdmin({ game_id: gameId, action: "add_team_to_game", target: teamId, reason });
  });
}

export async function removeTeamFromGame(gameId: string, teamId: string, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    must(await db().from("ledger").delete().eq("game_id", gameId).eq("team_id", teamId));
    must(await db().from("plan_slots").delete().eq("game_id", gameId).eq("team_id", teamId));
    must(await db().from("plans").delete().eq("game_id", gameId).eq("team_id", teamId));
    must(await db().from("slot_results").delete().eq("game_id", gameId).eq("team_id", teamId));
    must(await db().from("game_teams").delete().eq("game_id", gameId).eq("team_id", teamId));
    await logAdmin({ game_id: gameId, action: "remove_team_from_game", target: teamId, reason: r });
  });
}

export async function createBotTeams(gameId: string, count: number) {
  return act(async () => {
    const g = await gameOr404(gameId);
    const made: string[] = [];
    for (let i = 0; i < Math.min(20, count); i++) {
      const name = `Bot ${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
      const { data, error } = await db().from("teams").insert({ name, passcode_hash: "!" }).select("id").single();
      if (error) continue;
      await db().rpc("set_team_passcode", { p_team: data.id, p_passcode: "botbot" + Math.random().toString(36).slice(2, 8) });
      await db().from("game_teams").insert({ game_id: gameId, team_id: data.id, added_by_admin: true });
      made.push(data.id);
    }
    await writeStartRows(g, made);
    await logAdmin({ game_id: gameId, action: "create_bot_teams", after: { count: made.length } });
    return made.length;
  });
}

/** Bots save random valid plans for the current round (testing). */
export async function botsPlay(gameId: string) {
  return act(async () => {
    const g = await gameOr404(gameId);
    const state = await getState(gameId);
    if (!state.current_round_id) throw new Error("No round in progress.");
    const teams = await getGameTeams(gameId);
    const bots = teams.filter((t) => t.name.startsWith("Bot "));
    const cash = await computeCash(g);
    const rules = rulesOf(g);
    let saved = 0;
    for (const b of bots) {
      const c = isPractice(state.round_no) ? cash(b.id).practice : cash(b.id).spend;
      for (let attempt = 0; attempt < 20; attempt++) {
        const plan: PlanDraft = { slots: {} as PlanDraft["slots"], attack: null };
        for (const s of SLOT_CODES) {
          const air = Math.random() < 0.75;
          plan.slots[s] = air
            ? { genre: GENRE_CODES[Math.floor(Math.random() * 6)], marketing: Math.random() < 0.5 ? 0 : Math.floor(Math.random() * Math.min(15, rules.marketing_cap)) }
            : { genre: null, marketing: 0 };
        }
        const targets = teams.filter((t) => t.id !== b.id && t.is_active);
        if (Math.random() < 0.3 && targets.length)
          plan.attack = { teamId: targets[Math.floor(Math.random() * targets.length)].id, slot: SLOT_CODES[Math.floor(Math.random() * 4)] };
        if (validatePlan(plan, { rules, cash: c, myTeamId: b.id, validTargets: targets.map((t) => t.id) })) continue;
        await db().rpc("save_plan", {
          p_game: gameId, p_team: b.id, p_round: state.current_round_id,
          p_slots: SLOT_CODES.map((s) => ({ slot: s, genre: plan.slots[s].genre ?? "", marketing: plan.slots[s].marketing })),
          p_attack_team: plan.attack?.teamId ?? null, p_attack_slot: plan.attack?.slot ?? null, p_force: true,
        });
        // most bots lock in, like real teams would
        if (Math.random() < 0.7) await db().from("plans").update({ ready_at: new Date().toISOString() }).eq("team_id", b.id).eq("round_id", state.current_round_id);
        saved++;
        break;
      }
    }
    return saved;
  });
}

// ───────────────────────────── game data ─────────────────────────────

export async function getGameData(gameId: string) {
  return act(async () => {
    // games created before defaults existed (or with rounds deleted) get them filled in
    if (await ensureDefaultNights(gameId, { onlyMissing: true })) await logAdmin({ game_id: gameId, action: "load_default_nights", reason: "Missing rounds filled automatically" });
    const rounds = await getRounds(gameId);
    const out: { round_no: number; headline: string; spike: GenreCode | null; ratings: Ratings | null; shown: boolean; locked: boolean; published: boolean }[] = [];
    for (const n of ROUND_NOS) {
      const r = rounds.find((x) => x.round_no === n);
      out.push({
        round_no: n,
        headline: r?.headline ?? "",
        spike: r?.spike_genre ?? null,
        ratings: r ? await loadRatings(r.id) : null,
        shown: !!r?.ratings_shown_at,
        locked: !!r?.locked_at,
        published: !!r?.published_at,
      });
    }
    return out;
  });
}

export async function saveRoundData(gameId: string, roundNo: number, headline: string, spike: GenreCode | null, ratings: Ratings, reason?: string) {
  return act(async () => {
    await gameOr404(gameId);
    const problem = ratingsProblem(ratings);
    if (problem) throw new Error(problem);
    let round = await getRound(gameId, roundNo);
    if (round?.ratings_shown_at) needReason(reason);
    const before = round ? { headline: round.headline, ratings: await loadRatings(round.id) } : null;
    if (!round) {
      round = must(await db().from("rounds").insert({ game_id: gameId, round_no: roundNo, headline, spike_genre: spike }).select("*").single());
    } else {
      must(await db().from("rounds").update({ headline, spike_genre: spike }).eq("id", round.id));
    }
    const rows = SLOT_CODES.flatMap((s) => GENRE_CODES.map((g) => ({ round_id: round!.id, slot_code: s, genre_code: g, pct: ratings[s][g] })));
    must(await db().from("ratings").upsert(rows));
    await logAdmin({ game_id: gameId, action: "save_round_data", target: `round ${roundNo}`, before, after: { headline, spike, ratings }, reason });
  });
}

export async function loadSampleNights(gameId: string) {
  return act(async () => {
    await ensureDefaultNights(gameId, { onlyMissing: false });
    await logAdmin({ game_id: gameId, action: "load_default_nights" });
  });
}

export async function copyRatings(fromGameId: string, toGameId: string) {
  return act(async () => {
    const src = await getRounds(fromGameId);
    const dst = await getRounds(toGameId);
    let copied = 0;
    for (const r of src) {
      if (dst.find((d) => d.round_no === r.round_no)?.ratings_shown_at) continue;
      const ratings = await loadRatings(r.id);
      if (ratingsProblem(ratings)) continue;
      let target = dst.find((d) => d.round_no === r.round_no) ?? null;
      if (!target) target = must(await db().from("rounds").insert({ game_id: toGameId, round_no: r.round_no, headline: r.headline, spike_genre: r.spike_genre }).select("*").single());
      else must(await db().from("rounds").update({ headline: r.headline, spike_genre: r.spike_genre }).eq("id", target!.id));
      must(await db().from("ratings").upsert(SLOT_CODES.flatMap((s) => GENRE_CODES.map((g) => ({ round_id: target!.id, slot_code: s, genre_code: g, pct: ratings[s][g] })))));
      copied++;
    }
    await logAdmin({ game_id: toGameId, action: "copy_ratings", after: { from: fromGameId, copied } });
    return copied;
  });
}

// ───────────────────────────── live control ─────────────────────────────

export async function getLiveControl(gameId: string) {
  return act(async () => {
    const game = await gameOr404(gameId);
    const { view, state, teams, round } = await buildPublicView(game, { withStandings: true, admin: true });
    const plans: Awaited<ReturnType<typeof loadPlans>> = round ? await loadPlans(round.id) : new Map();
    const cashOf = await computeCash(game);
    return {
      game,
      view,
      raw: state,
      round,
      teams: teams.map((t) => {
        const c = cashOf(t.id);
        const p = plans.get(t.id);
        return {
          ...t,
          cash: isPractice(state.round_no) ? c.practice : c.spend,
          boardCash: c.board,
          plan: p ? { slots: p.slots, attack: p.attack, version: p.version, updated_at: p.updated_at, ready: p.ready } : null,
        };
      }),
    };
  });
}

export async function advancePhase(gameId: string, expect?: { phase: Phase; reveal_slot: number }) {
  return act(async () => {
    const g = await gameOr404(gameId);
    const before = await getState(gameId);
    await advance(g, expect);
    const after = await getState(gameId);
    await logAdmin({ game_id: gameId, action: "advance_phase", before: pickState(before), after: pickState(after) });
  });
}

function pickState(s: StateRow) {
  return { phase: s.phase, round_no: s.round_no, reveal_slot: s.reveal_slot, timer_ends_at: s.timer_ends_at };
}

export async function extendTimer(gameId: string, seconds = 60, reason?: string) {
  return act(async () => {
    const s = await getState(gameId);
    if (s.phase !== "deciding") throw new Error("The timer only runs while deciding.");
    if (s.timer_extended && seconds === 60 && !reason) throw new Error("+1 min was already used this round. Use 'Set timer' with a reason.");
    if (s.timer_paused_left != null) {
      must(await db().from("game_state").update({ timer_paused_left: s.timer_paused_left + seconds, timer_extended: true, updated_at: new Date().toISOString() }).eq("game_id", gameId));
    } else {
      const base = Math.max(Date.now(), s.timer_ends_at ? new Date(s.timer_ends_at).getTime() : Date.now());
      must(await db().from("game_state").update({ timer_ends_at: new Date(base + seconds * 1000).toISOString(), timer_extended: true, updated_at: new Date().toISOString() }).eq("game_id", gameId));
    }
    await logAdmin({ game_id: gameId, action: "extend_timer", after: { seconds }, reason });
  });
}

export async function setTimer(gameId: string, secondsLeft: number, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    const s = await getState(gameId);
    if (s.phase !== "deciding") throw new Error("The timer only runs while deciding.");
    must(await db().from("game_state").update({ timer_ends_at: new Date(Date.now() + secondsLeft * 1000).toISOString(), timer_paused_left: null, updated_at: new Date().toISOString() }).eq("game_id", gameId));
    await logAdmin({ game_id: gameId, action: "set_timer", after: { secondsLeft }, reason: r });
  });
}

export async function pauseTimer(gameId: string) {
  return act(async () => {
    const s = await getState(gameId);
    if (s.phase !== "deciding") throw new Error("Nothing to pause.");
    if (s.timer_paused_left != null) {
      must(await db().from("game_state").update({ timer_ends_at: new Date(Date.now() + s.timer_paused_left * 1000).toISOString(), timer_paused_left: null, updated_at: new Date().toISOString() }).eq("game_id", gameId));
      await logAdmin({ game_id: gameId, action: "resume_timer" });
    } else {
      const left = s.timer_ends_at ? Math.max(0, Math.round((new Date(s.timer_ends_at).getTime() - Date.now()) / 1000)) : 0;
      must(await db().from("game_state").update({ timer_ends_at: null, timer_paused_left: left, updated_at: new Date().toISOString() }).eq("game_id", gameId));
      await logAdmin({ game_id: gameId, action: "pause_timer", after: { left } });
    }
  });
}

export async function lockNow(gameId: string) {
  return act(async () => {
    const g = await gameOr404(gameId);
    const s = await getState(gameId);
    const ok = await lockRound(g, s);
    if (ok) await logAdmin({ game_id: gameId, action: "lock_round", target: `round ${s.round_no}` });
    return ok;
  });
}

export async function reopenDeciding(gameId: string, seconds: number, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    const s = await getState(gameId);
    if (!s.current_round_id) throw new Error("No round to re-open.");
    must(await db().rpc("apply_round_scoring", { p_round: s.current_round_id, p_results: [], p_ledger: [] }));
    must(await db().from("rounds").update({ locked_at: null, published_at: null }).eq("id", s.current_round_id));
    must(await db().from("game_state").update({
      phase: "deciding", reveal_slot: 0, timer_paused_left: null,
      timer_ends_at: new Date(Date.now() + Math.max(10, seconds) * 1000).toISOString(), updated_at: new Date().toISOString(),
    }).eq("game_id", gameId));
    await logAdmin({ game_id: gameId, action: "reopen_deciding", before: pickState(s), after: { seconds }, reason: r });
  });
}

export async function rescoreRound(gameId: string, roundNo: number, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    const g = await gameOr404(gameId);
    const round = await getRound(gameId, roundNo);
    if (!round) throw new Error("No such round.");
    const res = await scoreAndWrite(g, round);
    await logAdmin({ game_id: gameId, action: "rescore_round", target: `round ${roundNo}`, after: res.teams, reason: r });
  });
}

/** God mode: put the game into any phase / round / reveal slot. */
export async function forceState(gameId: string, patch: { phase: Phase; round_no: number | null; reveal_slot: number; timerSeconds?: number }, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    const before = await getState(gameId);
    let roundId: string | null = before.current_round_id;
    if (patch.round_no !== null && patch.round_no !== before.round_no) {
      const round = await getRound(gameId, patch.round_no);
      if (!round && patch.phase !== "lobby") throw new Error(`Round ${patch.round_no} has no data yet.`);
      roundId = round?.id ?? null;
    }
    must(await db().from("game_state").update({
      phase: patch.phase, round_no: patch.round_no, current_round_id: roundId, reveal_slot: Math.max(0, Math.min(3, patch.reveal_slot)),
      timer_ends_at: patch.phase === "deciding" ? new Date(Date.now() + (patch.timerSeconds ?? 120) * 1000).toISOString() : null,
      timer_paused_left: null, updated_at: new Date().toISOString(),
    }).eq("game_id", gameId));
    if (roundId && ["results", "halftime", "finished"].includes(patch.phase))
      must(await db().from("rounds").update({ published_at: new Date().toISOString() }).eq("id", roundId).is("published_at", null));
    await logAdmin({ game_id: gameId, action: "force_state", before: pickState(before), after: patch, reason: r });
  });
}

/** Edit any team's plan for any round, ignoring the timer (validation is optional). */
export async function adminEditPlan(gameId: string, teamId: string, roundNo: number, plan: PlanDraft, reason: string, skipValidation = false) {
  return act(async () => {
    const r = needReason(reason);
    const g = await gameOr404(gameId);
    const round = await getRound(gameId, roundNo);
    if (!round) throw new Error("No such round.");
    if (!skipValidation) {
      const teams = await getGameTeams(gameId);
      const cash = (await computeCash(g))(teamId);
      const err = validatePlan(plan, { rules: rulesOf(g), cash: isPractice(roundNo) ? cash.practice : cash.spend + 1e6, myTeamId: teamId, validTargets: teams.filter((t) => t.id !== teamId).map((t) => t.id) });
      if (err) throw new Error(err);
    }
    const before = (await loadPlans(round.id)).get(teamId) ?? null;
    const { error } = await db().rpc("save_plan", {
      p_game: gameId, p_team: teamId, p_round: round.id,
      p_slots: SLOT_CODES.map((s) => ({ slot: s, genre: plan.slots[s].genre ?? "", marketing: plan.slots[s].marketing })),
      p_attack_team: plan.attack?.teamId ?? null, p_attack_slot: plan.attack?.slot ?? null, p_force: true,
    });
    if (error) throw new Error(error.message);
    await logAdmin({ game_id: gameId, action: "edit_plan", target: `${teamId} round ${roundNo}`, before, after: plan, reason: r });
  });
}

// ───────────────────────────── results & money ─────────────────────────────

export async function getResultsData(gameId: string) {
  return act(async () => {
    const g = await gameOr404(gameId);
    const teams = await getGameTeams(gameId);
    const rounds = await getRounds(gameId);
    const [stand, results, ledger] = await Promise.all([
      standings(g, teams),
      db().from("slot_results").select("*").eq("game_id", gameId).then((r) => (must(r) ?? []) as Record<string, unknown>[]),
      db().from("ledger").select("*").eq("game_id", gameId).order("created_at").then((r) => (must(r) ?? []) as { id: number; team_id: string; round_no: number | null; kind: string; amount: number; note: string | null; created_at: string }[]),
    ]);
    const cash = await computeCash(g, rounds);
    return {
      teams: teams.map((t) => ({ id: t.id, name: t.name, channel: t.channel, ...cash(t.id) })),
      rounds: rounds.map((r) => ({ id: r.id, round_no: r.round_no, locked: !!r.locked_at, published: !!r.published_at })),
      standings: stand,
      results,
      ledger,
    };
  });
}

export async function adjustCash(gameId: string, teamId: string, amount: number, reason: string, roundNo: number | null = null) {
  return act(async () => {
    const r = needReason(reason);
    if (!Number.isFinite(amount) || amount === 0) throw new Error("Enter a non-zero amount.");
    must(await db().from("ledger").insert({ game_id: gameId, team_id: teamId, round_no: roundNo, kind: "admin_fix", amount: Math.round(amount * 10) / 10, note: r }));
    await logAdmin({ game_id: gameId, action: "adjust_cash", target: teamId, after: { amount }, reason: r });
  });
}

export async function deleteLedgerRow(gameId: string, id: number, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    const before = (await db().from("ledger").select("*").eq("id", id).single()).data;
    must(await db().from("ledger").delete().eq("id", id));
    await logAdmin({ game_id: gameId, action: "delete_ledger_row", before, reason: r });
  });
}

export async function exportCsv(gameId: string) {
  return act(async () => {
    const g = await gameOr404(gameId);
    const teams = await getGameTeams(gameId);
    const stand = await standings(g, teams);
    const members = (must(await db().from("team_members").select("team_id, students(name, roll_no, batch)")) ?? []) as unknown as { team_id: string; students: { name: string; roll_no: string; batch: number } }[];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const lines = [["rank", "team", "cash", "total_viewers", ...PLAY_ROUNDS.map((r) => `r${r}`), "members"].join(",")];
    for (const s of stand) {
      const m = members.filter((x) => x.team_id === s.teamId).map((x) => `${x.students.name} (${x.students.roll_no})`).join("; ");
      lines.push([s.rank, esc(s.name), s.cash, s.totalViewers, ...PLAY_ROUNDS.map((r) => s.perRound[r] ?? ""), esc(m)].join(","));
    }
    return lines.join("\n");
  });
}

// ───────────────────────────── audit log ─────────────────────────────

export async function getAuditLog(gameId?: string | null, limit = 300) {
  return act(async () => {
    let q = db().from("admin_log").select("*").order("created_at", { ascending: false }).limit(limit);
    if (gameId) q = q.or(`game_id.eq.${gameId},game_id.is.null`);
    return (must(await q) ?? []) as { id: number; game_id: string | null; action: string; target: string | null; before: unknown; after: unknown; reason: string | null; created_at: string }[];
  });
}

// ───────────────────────────── raw database ─────────────────────────────

const TABLE_KEYS: Record<string, string[]> = {
  students: ["id"], teams: ["id"], team_members: ["team_id", "student_id"], app_settings: ["id"], games: ["id"],
  game_teams: ["game_id", "team_id"], genres: ["code"], slots: ["code"], rounds: ["id"],
  ratings: ["round_id", "slot_code", "genre_code"], game_state: ["game_id"], plans: ["team_id", "round_id"],
  plan_slots: ["team_id", "round_id", "slot_code"], slot_results: ["round_id", "team_id", "slot_code"],
  ledger: ["id"], admin_log: ["id"],
};

export async function dbTables() {
  return act(async () => TABLE_KEYS);
}

function table(name: string) {
  if (!TABLE_KEYS[name]) throw new Error("Unknown table.");
  return name;
}

export async function dbSelect(name: string, opts: { limit?: number; offset?: number; filterCol?: string; filterVal?: string } = {}) {
  return act(async () => {
    const t = table(name);
    let q = db().from(t).select("*", { count: "exact" });
    if (opts.filterCol && opts.filterVal) q = q.ilike(opts.filterCol, `%${opts.filterVal}%`);
    const sortKey = t === "ledger" || t === "admin_log" ? "id" : TABLE_KEYS[t][0];
    q = q.order(sortKey, { ascending: !(t === "admin_log" || t === "ledger") }).range(opts.offset ?? 0, (opts.offset ?? 0) + (opts.limit ?? 100) - 1);
    const { data, error, count } = await q;
    if (error) throw new Error(error.message);
    return { rows: (data ?? []) as Record<string, unknown>[], count: count ?? 0, keys: TABLE_KEYS[t] };
  });
}

export async function dbUpdate(name: string, key: Record<string, unknown>, values: Record<string, unknown>, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    const t = table(name);
    let q = db().from(t).update(values);
    for (const k of TABLE_KEYS[t]) q = q.eq(k, key[k] as string);
    const { error } = await q;
    if (error) throw new Error(error.message);
    await logAdmin({ action: "db_update", target: `${t} ${JSON.stringify(key)}`, after: values, reason: r });
  });
}

export async function dbInsert(name: string, values: Record<string, unknown>, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    const t = table(name);
    const { error } = await db().from(t).insert(values);
    if (error) throw new Error(error.message);
    await logAdmin({ action: "db_insert", target: t, after: values, reason: r });
  });
}

export async function dbDelete(name: string, key: Record<string, unknown>, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    const t = table(name);
    let q = db().from(t).delete();
    for (const k of TABLE_KEYS[t]) q = q.eq(k, key[k] as string);
    const { error } = await q;
    if (error) throw new Error(error.message);
    await logAdmin({ action: "db_delete", target: `${t} ${JSON.stringify(key)}`, reason: r });
  });
}

export async function runSql(sql: string, reason: string) {
  return act(async () => {
    const q = sql.trim().replace(/;+\s*$/, "");
    if (!q) throw new Error("Write a query.");
    const readOnly = /^\s*(select|with|table|values|explain)\s/i.test(q);
    const r = readOnly ? reason : needReason(reason);
    const { data, error } = await db().rpc("admin_sql", { q });
    if (error) throw new Error(error.message);
    if (!readOnly) await logAdmin({ action: "run_sql", target: q.slice(0, 500), reason: r });
    return data as { rows?: Record<string, unknown>[]; ok?: boolean; row_count?: number };
  });
}

export type SlotPick = { slot: SlotCode; genre: GenreCode | null; marketing: number };

// ───────────────────────────── login links ─────────────────────────────

/**
 * Teams have no login. If a team's laptop loses its session, this issues a fresh hidden
 * passcode and returns it so the page can build a one-click /resume link.
 * Each new link replaces the previous one.
 */
export async function createLoginLink(teamId: string) {
  return act(async () => {
    const { data: team } = await db().from("teams").select("name").eq("id", teamId).single();
    if (!team) throw new Error("Team not found.");
    const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
    const code = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => alphabet[b % alphabet.length]).join("");
    const { error } = await db().rpc("set_team_passcode", { p_team: teamId, p_passcode: code });
    if (error) throw new Error(error.message);
    await logAdmin({ action: "create_login_link", target: team.name });
    return { team: team.name as string, code };
  });
}

// ───────────────────────────── reset everything ─────────────────────────────

/** Deletes every game (and its rounds, plans, results, cash), every team, and the audit log. Students and settings stay. */
export async function resetEverything(confirmText: string, reason: string) {
  return act(async () => {
    const r = needReason(reason);
    if (confirmText.trim().toUpperCase() !== "RESET") throw new Error("Type RESET to confirm.");
    const games = (must(await db().from("games").select("id")) ?? []) as { id: string }[];
    const teams = (must(await db().from("teams").select("id")) ?? []) as { id: string }[];
    if (games.length) must(await db().from("games").delete().in("id", games.map((g) => g.id)));
    if (teams.length) must(await db().from("teams").delete().in("id", teams.map((t) => t.id)));
    must(await db().from("admin_log").delete().gte("id", 0));
    await logAdmin({ action: "reset_everything", after: { games: games.length, teams: teams.length }, reason: r });
    (await cookies()).delete(SELECTED);
    return { games: games.length, teams: teams.length };
  });
}

// ───────────────────────────── leaderboards ─────────────────────────────

export interface RoundBoardRow { teamId: string; name: string; channel: number; profit: number; viewers: number; revenue: number; costs: number; rank: number }

/** Overall standings plus a leaderboard for every round (admins also see locked, unpublished rounds). */
export async function getLeaderboards(gameId: string) {
  return act(async () => {
    const g = await gameOr404(gameId);
    const teams = await getGameTeams(gameId);
    const [rounds, overall, ledger, results] = await Promise.all([
      getRounds(gameId),
      standings(g, teams),
      db().from("ledger").select("team_id, round_no, kind, amount").eq("game_id", gameId).then((r) => (must(r) ?? []) as { team_id: string; round_no: number | null; kind: string; amount: number }[]),
      db().from("slot_results").select("round_id, team_id, viewers").eq("game_id", gameId).then((r) => (must(r) ?? []) as { round_id: string; team_id: string; viewers: number }[]),
    ]);
    const r1 = (x: number) => Math.round(x * 10) / 10;
    const byRound: Record<number, { status: "published" | "locked" | "upcoming"; rows: RoundBoardRow[] }> = {};
    for (const round of rounds) {
      const rows = teams.map((t) => {
        const mine = ledger.filter((l) => l.team_id === t.id && l.round_no === round.round_no && l.kind !== "start");
        const revenue = mine.filter((l) => l.kind === "revenue").reduce((a, l) => a + Number(l.amount), 0);
        const profit = mine.reduce((a, l) => a + Number(l.amount), 0);
        const viewers = results.filter((x) => x.round_id === round.id && x.team_id === t.id).reduce((a, x) => a + Number(x.viewers), 0);
        return { teamId: t.id, name: t.name, channel: t.channel, profit: r1(profit), viewers: r1(viewers), revenue: r1(revenue), costs: r1(revenue - profit), rank: 0 };
      });
      rows.sort((a, b) => b.profit - a.profit || b.viewers - a.viewers || a.name.localeCompare(b.name));
      rows.forEach((x, i) => (x.rank = i + 1));
      byRound[round.round_no] = { status: round.published_at ? "published" : round.locked_at ? "locked" : "upcoming", rows };
    }
    return { game: { id: g.id, name: g.name, status: g.status }, overall, byRound };
  });
}
