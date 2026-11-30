import "server-only";
import { db, must } from "./supabase";
import {
  attackLog, autoLockIfDue, buildReveal, getGameTeams, getState, loadRatings, rulesOf, standings,
  type GameRow, type GameTeam, type RevealSlot, type RoundRow, type StandingRow, type StateRow,
} from "./game";
import { splitEvents, type GenreCode, type Phase, type Ratings, type Rules } from "./constants";

export interface PublicView {
  serverNow: number;
  game: { id: string; name: string; code: string; status: GameRow["status"] };
  rules: Rules;
  state: Pick<StateRow, "phase" | "round_no" | "timer_ends_at" | "timer_paused_left" | "timer_extended" | "reveal_slot">;
  /** events = "what's going on" items (one per line in rounds.headline). spike is admin-only. */
  round: { round_no: number; headline: string; events: string[]; spike: GenreCode | null } | null;
  ratings: Ratings | null;
  reveal: RevealSlot[] | null;
  standings: StandingRow[] | null;
  attacks: { round: number; attacker: string; target: string; slot: string }[] | null;
  teams: { id: string; name: string; channel: number; saved: boolean; ready: boolean; online: boolean; active: boolean }[];
}

// Genre shares are secret until the reveal. Teams and the big screen only get them from then on;
// admins (Live control) can see them all round.
const SHOW_RATINGS: Phase[] = ["revealing", "results"];
const SHOW_RATINGS_ADMIN: Phase[] = ["ratings", "deciding", "locked", "revealing", "results"];

export async function buildPublicView(game: GameRow, opts: { withStandings?: boolean; admin?: boolean } = {}): Promise<{ view: PublicView; state: StateRow; teams: GameTeam[]; round: RoundRow | null }> {
  let state = await getState(game.id);
  state = await autoLockIfDue(game, state);
  const [teams, round] = await Promise.all([
    getGameTeams(game.id),
    state.current_round_id
      ? db().from("rounds").select("*").eq("id", state.current_round_id).maybeSingle().then((r) => r.data as RoundRow | null)
      : Promise.resolve(null),
  ]);

  const showRatings = round && (opts.admin ? SHOW_RATINGS_ADMIN : SHOW_RATINGS).includes(state.phase);
  const showReveal = round && (state.phase === "revealing" || state.phase === "results");
  const showStandings = opts.withStandings || ["results", "halftime", "finished", "lobby"].includes(state.phase);

  const [ratings, reveal, stand, attacks, saved] = await Promise.all([
    showRatings ? loadRatings(round!.id) : Promise.resolve(null),
    showReveal ? buildReveal(game, round!, state.phase === "results" ? 3 : state.reveal_slot, teams) : Promise.resolve(null),
    showStandings ? standings(game, teams) : Promise.resolve(null),
    showStandings ? attackLog(game.id, teams) : Promise.resolve(null),
    round && state.phase === "deciding"
      ? db().from("plans").select("team_id, ready_at").eq("round_id", round.id).then((r) => new Map(((must(r) ?? []) as { team_id: string; ready_at: string | null }[]).map((x) => [x.team_id, !!x.ready_at])))
      : Promise.resolve(new Map<string, boolean>()),
  ]);

  const now = Date.now();
  const view: PublicView = {
    serverNow: now,
    game: { id: game.id, name: game.name, code: game.code, status: game.status },
    rules: rulesOf(game),
    state: {
      phase: state.phase, round_no: state.round_no, timer_ends_at: state.timer_ends_at,
      timer_paused_left: state.timer_paused_left, timer_extended: state.timer_extended, reveal_slot: state.reveal_slot,
    },
    round: round
      ? {
          round_no: round.round_no,
          headline: round.headline,
          events: splitEvents(round.headline),
          spike: opts.admin ? round.spike_genre : null,
        }
      : null,
    ratings,
    reveal,
    standings: stand,
    attacks,
    teams: teams.map((t) => ({
      id: t.id, name: t.name, channel: t.channel, saved: saved.has(t.id), ready: saved.get(t.id) === true, active: t.is_active,
      online: !!t.last_seen && now - new Date(t.last_seen).getTime() < 15000,
    })),
  };
  return { view, state, teams, round };
}
