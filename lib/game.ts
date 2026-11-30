import "server-only";
import { db, must } from "./supabase";
import { emptyRatings, GENRE_CODES, isPractice, ROUND_NOS, SLOT_CODES, type GenreCode, type Phase, type Ratings, type Rules, type SlotCode } from "./constants";
import { scoreRound, type TeamPlan } from "./scoring";
import { nextStep } from "./phase";
import { rulesOf } from "./rules-client";
import { DEFAULT_NIGHTS } from "./default-nights";

// ───────────────────────────── types ─────────────────────────────

export interface GameRow {
  id: string;
  name: string;
  code: string;
  status: "draft" | "open" | "running" | "finished";
  start_cash: number;
  marketing_cap: number;
  attack_cost: number;
  min_real_shows: number;
  decide_seconds: number;
  slot_config: Rules["slot_config"];
  screen_key: string;
  created_at: string;
  started_at: string | null;
  finished_at: string | null;
}

export interface StateRow {
  game_id: string;
  phase: Phase;
  round_no: number | null;
  current_round_id: string | null;
  timer_ends_at: string | null;
  timer_paused_left: number | null;
  timer_extended: boolean;
  reveal_slot: number;
  updated_at: string;
}

export interface RoundRow {
  id: string;
  game_id: string;
  round_no: number;
  headline: string;
  spike_genre: GenreCode | null;
  ratings_shown_at: string | null;
  locked_at: string | null;
  published_at: string | null;
}

export interface GameTeam {
  id: string;
  name: string;
  is_active: boolean;
  joined_at: string;
  last_seen: string | null;
  added_by_admin: boolean;
  channel: number;
  created_at: string;
}

export interface StandingRow {
  teamId: string;
  name: string;
  channel: number;
  isActive: boolean;
  cash: number; // leaderboard cash: published rounds only
  change: number; // in the latest published round
  totalViewers: number;
  rank: number;
  perRound: Record<number, number>;
}

export interface RevealSlot {
  slot: SlotCode;
  viewers: number;
  cost: number;
  genres: {
    genre: GenreCode;
    pct: number;
    want: number;
    switchedOff: boolean;
    teams: { teamId: string; name: string; channel: number; marketing: number; before: number; viewers: number; attacked: boolean; profit: number }[];
  }[];
  attacks: { attacker: string; target: string }[];
  reruns: string[];
}

// ───────────────────────────── loaders ─────────────────────────────

export { rulesOf };

export async function getLiveGame(): Promise<GameRow | null> {
  const rows = must(await db().from("games").select("*").in("status", ["open", "running"]).limit(1));
  return (rows?.[0] as GameRow) ?? null;
}

export async function getGame(id: string): Promise<GameRow | null> {
  const { data } = await db().from("games").select("*").eq("id", id).maybeSingle();
  return (data as GameRow) ?? null;
}

export async function getGameByCode(code: string): Promise<GameRow | null> {
  const { data } = await db().from("games").select("*").eq("code", code.toUpperCase().trim()).maybeSingle();
  return (data as GameRow) ?? null;
}

export async function getState(gameId: string): Promise<StateRow> {
  const { data } = await db().from("game_state").select("*").eq("game_id", gameId).maybeSingle();
  if (data) return data as StateRow;
  const created = must(await db().from("game_state").insert({ game_id: gameId }).select("*").single());
  return created as unknown as StateRow;
}

export async function getRounds(gameId: string): Promise<RoundRow[]> {
  return (must(await db().from("rounds").select("*").eq("game_id", gameId).order("round_no")) ?? []) as RoundRow[];
}

export async function getRound(gameId: string, roundNo: number): Promise<RoundRow | null> {
  const { data } = await db().from("rounds").select("*").eq("game_id", gameId).eq("round_no", roundNo).maybeSingle();
  return (data as RoundRow) ?? null;
}

export async function loadRatings(roundId: string): Promise<Ratings> {
  const rows = must(await db().from("ratings").select("slot_code, genre_code, pct").eq("round_id", roundId)) ?? [];
  const r = emptyRatings();
  for (const row of rows as { slot_code: SlotCode; genre_code: GenreCode; pct: number }[]) r[row.slot_code][row.genre_code] = row.pct;
  return r;
}

export function ratingsProblem(r: Ratings): string | null {
  for (const s of SLOT_CODES) {
    const vals = GENRE_CODES.map((g) => r[s]?.[g] ?? 0);
    const sum = vals.reduce((a, b) => a + b, 0);
    if (sum !== 100) return `${s} adds up to ${sum}%, not 100%.`;
    if (vals.some((v) => !Number.isInteger(v) || v < 0)) return `${s} has a value that isn't a whole percent.`;
  }
  return null;
}

export async function getGameTeams(gameId: string): Promise<GameTeam[]> {
  const rows = must(
    await db()
      .from("game_teams")
      .select("joined_at, last_seen, added_by_admin, teams!inner(id, name, is_active, created_at)")
      .eq("game_id", gameId)
      .order("joined_at"),
  ) as unknown as { joined_at: string; last_seen: string | null; added_by_admin: boolean; teams: { id: string; name: string; is_active: boolean; created_at: string } }[];
  return (rows ?? []).map((r, i) => ({
    id: r.teams.id,
    name: r.teams.name,
    is_active: r.teams.is_active,
    created_at: r.teams.created_at,
    joined_at: r.joined_at,
    last_seen: r.last_seen,
    added_by_admin: r.added_by_admin,
    channel: i + 1,
  }));
}

interface LedgerRow { team_id: string; round_no: number | null; kind: string; amount: number }

/** Cash is never stored: it is always the sum of ledger rows (PRD §17). */
export async function computeCash(game: GameRow, rounds?: RoundRow[]) {
  const [ledger, rs] = await Promise.all([
    db().from("ledger").select("team_id, round_no, kind, amount").eq("game_id", game.id).then((r) => (must(r) ?? []) as LedgerRow[]),
    rounds ? Promise.resolve(rounds) : getRounds(game.id),
  ]);
  const published = new Set(rs.filter((r) => r.published_at).map((r) => r.round_no));
  const out = new Map<string, { spend: number; board: number; practice: number; hasStart: boolean; perRound: Record<number, number> }>();
  const get = (t: string) => {
    if (!out.has(t)) out.set(t, { spend: 0, board: 0, practice: 0, hasStart: false, perRound: {} });
    return out.get(t)!;
  };
  for (const row of ledger) {
    const c = get(row.team_id);
    const amt = Number(row.amount);
    if (row.kind === "start") { c.hasStart = true; c.spend += amt; c.board += amt; continue; }
    const rn = row.round_no;
    const visible = row.kind !== "revenue" || (rn !== null && published.has(rn));
    if (isPractice(rn)) { if (visible) c.practice += amt; continue; }
    if (visible) c.spend += amt;
    if (rn === null || published.has(rn)) {
      c.board += amt;
      if (rn !== null) c.perRound[rn] = (c.perRound[rn] ?? 0) + amt;
    }
  }
  const start = Number(game.start_cash);
  const r1 = (x: number) => Math.round(x * 10) / 10;
  return (teamId: string) => {
    const c = out.get(teamId) ?? { spend: 0, board: 0, practice: 0, hasStart: false, perRound: {} };
    const base = c.hasStart ? 0 : start;
    return {
      spend: r1(base + c.spend),
      board: r1(base + c.board),
      practice: r1(start + c.practice),
      perRound: c.perRound,
    };
  };
}

/** The cash a team can spend right now (practice round uses practice money). */
export async function spendableCash(game: GameRow, teamId: string, roundNo: number | null) {
  const cash = await computeCash(game);
  const c = cash(teamId);
  return isPractice(roundNo) ? c.practice : c.spend;
}

export async function standings(game: GameRow, teams?: GameTeam[]): Promise<StandingRow[]> {
  const [gt, rounds] = await Promise.all([teams ? Promise.resolve(teams) : getGameTeams(game.id), getRounds(game.id)]);
  const cash = await computeCash(game, rounds);
  const publishedIds = rounds.filter((r) => r.published_at && r.round_no >= 1).map((r) => r.id);
  const lastPublished = Math.max(0, ...rounds.filter((r) => r.published_at && r.round_no >= 1).map((r) => r.round_no));
  const viewers = new Map<string, number>();
  if (publishedIds.length) {
    const rows = (must(await db().from("slot_results").select("team_id, viewers").in("round_id", publishedIds)) ?? []) as { team_id: string; viewers: number }[];
    for (const r of rows) viewers.set(r.team_id, (viewers.get(r.team_id) ?? 0) + Number(r.viewers));
  }
  const list = gt.map((t) => {
    const c = cash(t.id);
    return {
      teamId: t.id, name: t.name, channel: t.channel, isActive: t.is_active,
      cash: c.board, change: Math.round((c.perRound[lastPublished] ?? 0) * 10) / 10,
      totalViewers: Math.round((viewers.get(t.id) ?? 0) * 10) / 10, rank: 0, perRound: c.perRound,
      created: t.created_at,
    };
  });
  list.sort((a, b) => b.cash - a.cash || b.totalViewers - a.totalViewers || a.created.localeCompare(b.created));
  return list.map((r, i) => ({ ...r, rank: i + 1 }));
}

export async function attackLog(gameId: string, teams: GameTeam[], onlyPublished = true) {
  const rounds = await getRounds(gameId);
  const ok = rounds.filter((r) => r.round_no >= 1 && (onlyPublished ? r.published_at : r.locked_at));
  if (!ok.length) return [];
  const rows = (must(
    await db().from("plans").select("round_id, team_id, attack_team_id, attack_slot").in("round_id", ok.map((r) => r.id)).not("attack_team_id", "is", null),
  ) ?? []) as { round_id: string; team_id: string; attack_team_id: string; attack_slot: SlotCode }[];
  const name = (id: string) => teams.find((t) => t.id === id)?.name ?? "—";
  return rows
    .map((r) => ({ round: ok.find((x) => x.id === r.round_id)!.round_no, attacker: name(r.team_id), target: name(r.attack_team_id), slot: r.attack_slot }))
    .sort((a, b) => b.round - a.round);
}

// ───────────────────────────── plans ─────────────────────────────

export type LoadedPlan = TeamPlan & { version: number; updated_at: string; ready: boolean };

export async function loadPlans(roundId: string): Promise<Map<string, LoadedPlan>> {
  const [plans, slots] = await Promise.all([
    db().from("plans").select("*").eq("round_id", roundId).then((r) => (must(r) ?? []) as { team_id: string; attack_team_id: string | null; attack_slot: SlotCode | null; version: number; updated_at: string; ready_at: string | null }[]),
    db().from("plan_slots").select("*").eq("round_id", roundId).then((r) => (must(r) ?? []) as { team_id: string; slot_code: SlotCode; genre_code: GenreCode | null; marketing: number }[]),
  ]);
  const map = new Map<string, LoadedPlan>();
  for (const p of plans) {
    const s = {} as TeamPlan["slots"];
    for (const code of SLOT_CODES) s[code] = { genre: null, marketing: 0 };
    map.set(p.team_id, {
      teamId: p.team_id, slots: s, version: p.version, updated_at: p.updated_at, ready: !!p.ready_at,
      attack: p.attack_team_id && p.attack_slot ? { teamId: p.attack_team_id, slot: p.attack_slot } : null,
    });
  }
  for (const row of slots) {
    const p = map.get(row.team_id);
    if (p) p.slots[row.slot_code] = { genre: row.genre_code, marketing: row.marketing };
  }
  return map;
}

// ───────────────────────────── scoring ─────────────────────────────

export async function scoreAndWrite(game: GameRow, round: RoundRow) {
  const [teams, plans, ratings] = await Promise.all([getGameTeams(game.id), loadPlans(round.id), loadRatings(round.id)]);
  const rules = rulesOf(game);
  const activeIds = new Set(teams.filter((t) => t.is_active).map((t) => t.id));
  const result = scoreRound({
    slotConfig: rules.slot_config,
    ratings,
    attackCost: rules.attack_cost,
    teamIds: teams.map((t) => t.id),
    plans: [...plans.values()].filter((p) => activeIds.has(p.teamId)),
  });

  const results = result.slotResults.map((r) => ({
    game_id: game.id, team_id: r.teamId, slot_code: r.slot, genre_code: r.genre ?? "",
    want_viewers: r.wantViewers, viewers_before_attack: r.viewersBeforeAttack, attacked: r.attacked,
    attacked_by: r.attackedBy, viewers: r.viewers, revenue: r.revenue, show_cost: r.showCost,
    marketing: r.marketing, profit: r.profit,
  }));
  const ledger: Record<string, unknown>[] = [];
  for (const t of Object.values(result.teams)) {
    const base = { game_id: game.id, team_id: t.teamId, round_no: round.round_no };
    if (t.showCost) ledger.push({ ...base, kind: "show_cost", amount: -t.showCost, note: `Round ${round.round_no} show costs` });
    if (t.marketing) ledger.push({ ...base, kind: "marketing", amount: -t.marketing, note: `Round ${round.round_no} marketing` });
    if (t.attackCost) ledger.push({ ...base, kind: "attack", amount: -t.attackCost, note: `Round ${round.round_no} attack ad` });
    if (t.revenue) ledger.push({ ...base, kind: "revenue", amount: t.revenue, note: `Round ${round.round_no} viewers` });
  }
  must(await db().rpc("apply_round_scoring", { p_round: round.id, p_results: results, p_ledger: ledger }));
  must(await db().from("rounds").update({ locked_at: round.locked_at ?? new Date().toISOString() }).eq("id", round.id));
  return result;
}

/** Lock the current round exactly once, even if several callers race. */
export async function lockRound(game: GameRow, state: StateRow): Promise<boolean> {
  const { data } = await db()
    .from("game_state")
    .update({ phase: "locked", timer_ends_at: null, timer_paused_left: null, updated_at: new Date().toISOString() })
    .eq("game_id", game.id)
    .eq("phase", "deciding")
    .select("game_id");
  if (!data?.length) return false;
  const round = state.current_round_id
    ? ((must(await db().from("rounds").select("*").eq("id", state.current_round_id).single())) as RoundRow)
    : null;
  if (round) {
    must(await db().from("rounds").update({ locked_at: new Date().toISOString() }).eq("id", round.id));
    await scoreAndWrite(game, { ...round, locked_at: new Date().toISOString() });
  }
  return true;
}

/** Called by every poller: auto-lock once the server timer runs out (2 s grace). */
export async function autoLockIfDue(game: GameRow, state: StateRow): Promise<StateRow> {
  if (state.phase === "deciding" && state.timer_ends_at && Date.now() > new Date(state.timer_ends_at).getTime() + 2000) {
    await lockRound(game, state);
    return getState(game.id);
  }
  return state;
}

// ───────────────────────────── phase machine ─────────────────────────────

async function setState(gameId: string, patch: Partial<StateRow>) {
  must(await db().from("game_state").update({ ...patch, updated_at: new Date().toISOString() }).eq("game_id", gameId));
}

export async function writeStartRows(game: GameRow, teamIds: string[]) {
  if (!teamIds.length) return;
  const existing = (must(await db().from("ledger").select("team_id").eq("game_id", game.id).eq("kind", "start")) ?? []) as { team_id: string }[];
  const have = new Set(existing.map((e) => e.team_id));
  const rows = teamIds.filter((t) => !have.has(t)).map((t) => ({ game_id: game.id, team_id: t, kind: "start", amount: game.start_cash, note: "Starting cash" }));
  if (rows.length) must(await db().from("ledger").insert(rows));
}

/**
 * Write the default nights (lib/default-nights) into a game.
 * onlyMissing: just create rounds that don't exist yet (never touches edited rounds).
 * Otherwise: reset every round whose ratings haven't been shown.
 */
export async function ensureDefaultNights(gameId: string, opts: { onlyMissing: boolean }) {
  const rounds = await getRounds(gameId);
  let filled = 0;
  for (const n of ROUND_NOS) {
    const existing = rounds.find((r) => r.round_no === n) ?? null;
    if (existing && (opts.onlyMissing || existing.ratings_shown_at)) continue;
    const night = DEFAULT_NIGHTS[n];
    const round = existing
      ? (must(await db().from("rounds").update({ headline: night.headline, spike_genre: night.spike }).eq("id", existing.id).select("*").single()) as RoundRow)
      : (must(await db().from("rounds").insert({ game_id: gameId, round_no: n, headline: night.headline, spike_genre: night.spike }).select("*").single()) as RoundRow);
    must(await db().from("ratings").upsert(SLOT_CODES.flatMap((s) => GENRE_CODES.map((g) => ({ round_id: round.id, slot_code: s, genre_code: g, pct: night.ratings[s][g] })))));
    filled++;
  }
  return filled;
}

export async function startRound(game: GameRow, n: number) {
  await ensureDefaultNights(game.id, { onlyMissing: true });
  const round = await getRound(game.id, n);
  if (!round) throw new Error(`Round ${n} has no ratings yet. Add them on the Game data page.`);
  const problem = ratingsProblem(await loadRatings(round.id));
  if (problem) throw new Error(`Round ${n}: ${problem}`);

  if (n >= 1 && game.status !== "running") {
    // Round 1 starts: joining closes, practice money is wiped, start cash is written
    must(await db().from("games").update({ status: "running", started_at: new Date().toISOString() }).eq("id", game.id));
    must(await db().from("ledger").delete().eq("game_id", game.id).lte("round_no", 0));
    const teams = await getGameTeams(game.id);
    await writeStartRows(game, teams.map((t) => t.id));
  }
  must(await db().from("rounds").update({ ratings_shown_at: new Date().toISOString() }).eq("id", round.id));
  await setState(game.id, {
    phase: "ratings", round_no: n, current_round_id: round.id, reveal_slot: 0,
    timer_ends_at: null, timer_paused_left: null, timer_extended: false,
  });
}

export async function advance(game: GameRow, expect?: { phase: Phase; reveal_slot: number }) {
  if (game.status === "draft") throw new Error("Open the game for joining first.");
  if (game.status === "finished") throw new Error("This game is finished.");
  const state = await getState(game.id);
  if (expect && (expect.phase !== state.phase || expect.reveal_slot !== state.reveal_slot))
    throw new Error("Someone already moved the game on. Refreshed.");
  const step = nextStep(state, game.status);
  switch (step.action) {
    case "start_round":
      return startRound(game, step.nextRound!);
    case "start_timer":
      return setState(game.id, {
        phase: "deciding",
        timer_ends_at: new Date(Date.now() + game.decide_seconds * 1000).toISOString(),
        timer_paused_left: null,
      });
    case "lock":
      await lockRound(game, state);
      return;
    case "lock_reveal":
      // One press: stop the timer, lock + score, and go straight to the 7 PM reveal on every screen.
      await lockRound(game, state);
      return setState(game.id, { phase: "revealing", reveal_slot: 0, timer_ends_at: null, timer_paused_left: null });
    case "reveal":
      return setState(game.id, { phase: "revealing", reveal_slot: 0 });
    case "next_slot":
      return setState(game.id, { reveal_slot: Math.min(3, state.reveal_slot + 1) });
    case "publish":
      if (state.current_round_id)
        must(await db().from("rounds").update({ published_at: new Date().toISOString() }).eq("id", state.current_round_id));
      return setState(game.id, { phase: "results", reveal_slot: 3 });
    case "halftime":
      return setState(game.id, { phase: "halftime" });
    case "finish":
      must(await db().from("games").update({ status: "finished", finished_at: new Date().toISOString() }).eq("id", game.id));
      return setState(game.id, { phase: "finished" });
    case "none":
      throw new Error("Nothing to do from here.");
  }
}

// ───────────────────────────── reveal ─────────────────────────────

export async function buildReveal(game: GameRow, round: RoundRow, upToSlot: number, teams?: GameTeam[]): Promise<RevealSlot[]> {
  const [gt, ratings, resRows, plans] = await Promise.all([
    teams ? Promise.resolve(teams) : getGameTeams(game.id),
    loadRatings(round.id),
    db().from("slot_results").select("*").eq("round_id", round.id).then((r) => (must(r) ?? []) as {
      team_id: string; slot_code: SlotCode; genre_code: GenreCode | null; marketing: number; viewers_before_attack: number; viewers: number; attacked: boolean; profit: number;
    }[]),
    loadPlans(round.id),
  ]);
  const rules = rulesOf(game);
  const byId = new Map(gt.map((t) => [t.id, t]));
  const out: RevealSlot[] = [];
  SLOT_CODES.slice(0, upToSlot + 1).forEach((s) => {
    const cfg = rules.slot_config[s];
    const rows = resRows.filter((r) => r.slot_code === s);
    out.push({
      slot: s,
      viewers: cfg.viewers,
      cost: cfg.cost,
      genres: GENRE_CODES.map((g) => {
        const pct = ratings[s][g];
        const airing = rows.filter((r) => r.genre_code === g);
        return {
          genre: g, pct, want: (cfg.viewers * pct) / 100, switchedOff: airing.length === 0,
          teams: airing
            .map((r) => ({
              teamId: r.team_id, name: byId.get(r.team_id)?.name ?? "?", channel: byId.get(r.team_id)?.channel ?? 0,
              marketing: Number(r.marketing), before: Number(r.viewers_before_attack), viewers: Number(r.viewers),
              attacked: r.attacked, profit: Number(r.profit),
            }))
            .sort((a, b) => b.viewers - a.viewers),
        };
      }),
      attacks: [...plans.values()]
        .filter((p) => p.attack?.slot === s)
        .map((p) => ({ attacker: byId.get(p.teamId)?.name ?? "?", target: byId.get(p.attack!.teamId)?.name ?? "?" })),
      reruns: rows.filter((r) => !r.genre_code).map((r) => byId.get(r.team_id)?.name ?? "?"),
    });
  });
  return out;
}

/**
 * Broadcast "something changed" to every screen watching a game: bumping game_state
 * fires the Realtime event that phones, the big screen and admin pages listen to.
 */
export async function touchGame(gameId?: string | null) {
  const id = gameId ?? (await getLiveGame())?.id;
  if (!id) return;
  await db().from("game_state").update({ updated_at: new Date().toISOString() }).eq("game_id", id);
}

export async function logAdmin(entry: { game_id?: string | null; action: string; target?: string | null; before?: unknown; after?: unknown; reason?: string | null }) {
  await db().from("admin_log").insert({
    game_id: entry.game_id ?? null, action: entry.action, target: entry.target ?? null,
    before: entry.before ?? null, after: entry.after ?? null, reason: entry.reason ?? null,
  });
  // every admin change is pushed to all screens immediately
  if (entry.action !== "admin_login") await touchGame(entry.game_id).catch(() => {});
}

export function makeGameCode(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}
