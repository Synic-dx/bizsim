import { GENRE_CODES, SLOT_CODES, type GenreCode, type Ratings, type SlotCode, type SlotConfig } from "./constants";

export interface PlanSlot {
  genre: GenreCode | null; // null = Rerun
  marketing: number;
}

export interface TeamPlan {
  teamId: string;
  slots: Record<SlotCode, PlanSlot>;
  attack: { teamId: string; slot: SlotCode } | null;
}

export interface SlotResult {
  teamId: string;
  slot: SlotCode;
  genre: GenreCode | null;
  wantViewers: number;
  viewersBeforeAttack: number;
  attacked: boolean;
  attackedBy: string[];
  viewers: number;
  revenue: number;
  showCost: number;
  marketing: number;
  profit: number;
}

export interface TeamRoundResult {
  teamId: string;
  showCost: number;
  marketing: number;
  attackCost: number;
  revenue: number;
  viewers: number;
  roundTotal: number;
}

export interface RoundScore {
  slotResults: SlotResult[];
  teams: Record<string, TeamRoundResult>;
}

/** Round DOWN to 1 decimal so shares never add up to more than the genre's total. */
export function round1(x: number): number {
  return Math.floor(x * 10 + 1e-6) / 10;
}

const r1 = (x: number) => Math.round(x * 10) / 10; // money sums (exact tenths)

export function rerunPlan(teamId: string): TeamPlan {
  const slots = {} as Record<SlotCode, PlanSlot>;
  for (const s of SLOT_CODES) slots[s] = { genre: null, marketing: 0 };
  return { teamId, slots, attack: null };
}

/**
 * Pure scoring function (PRD §18).
 * `teamIds` is every team in the game; teams without a plan air Reruns everywhere.
 */
export function scoreRound(args: {
  slotConfig: SlotConfig;
  ratings: Ratings;
  plans: TeamPlan[];
  teamIds: string[];
  attackCost: number;
}): RoundScore {
  const { slotConfig, ratings, attackCost } = args;
  const byTeam = new Map<string, TeamPlan>();
  for (const p of args.plans) byTeam.set(p.teamId, p);
  const plans = args.teamIds.map((id) => byTeam.get(id) ?? rerunPlan(id));

  // who attacked whom, where (self-attacks ignored)
  const attackers = new Map<string, string[]>(); // key `${target}|${slot}`
  for (const p of plans) {
    if (p.attack && p.attack.teamId !== p.teamId) {
      const k = `${p.attack.teamId}|${p.attack.slot}`;
      attackers.set(k, [...(attackers.get(k) ?? []), p.teamId]);
    }
  }

  const slotResults: SlotResult[] = [];

  for (const s of SLOT_CODES) {
    const cfg = slotConfig[s];
    const shares = new Map<string, { share: number; want: number }>();

    for (const g of GENRE_CODES) {
      const want = (cfg.viewers * (ratings[s]?.[g] ?? 0)) / 100;
      const airing = plans.filter((p) => p.slots[s].genre === g);
      if (airing.length === 0) continue; // viewers switch off
      const n = airing.length;
      const totalM = airing.reduce((a, p) => a + p.slots[s].marketing, 0);
      for (const p of airing) {
        let share: number;
        if (n === 1) share = want;
        else if (totalM === 0) share = want / n;
        else share = want / 3 / n + ((want * 2) / 3) * (p.slots[s].marketing / totalM);
        shares.set(p.teamId, { share, want });
      }
    }

    for (const p of plans) {
      const ps = p.slots[s];
      const by = attackers.get(`${p.teamId}|${s}`) ?? [];
      if (ps.genre === null) {
        slotResults.push({
          teamId: p.teamId, slot: s, genre: null, wantViewers: 0, viewersBeforeAttack: 0,
          attacked: by.length > 0, attackedBy: by, viewers: 0, revenue: 0, showCost: 0, marketing: 0, profit: 0,
        });
        continue;
      }
      const { share, want } = shares.get(p.teamId)!;
      const attacked = by.length > 0;
      const viewers = round1(attacked ? share / 2 : share); // halved once max
      const profit = r1(viewers - cfg.cost - ps.marketing);
      slotResults.push({
        teamId: p.teamId, slot: s, genre: ps.genre, wantViewers: round1(want),
        viewersBeforeAttack: round1(share), attacked, attackedBy: by, viewers, revenue: viewers,
        showCost: cfg.cost, marketing: ps.marketing, profit,
      });
    }
  }

  const teams: Record<string, TeamRoundResult> = {};
  for (const p of plans) {
    const rows = slotResults.filter((r) => r.teamId === p.teamId);
    const showCost = r1(rows.reduce((a, r) => a + r.showCost, 0));
    const marketing = r1(rows.reduce((a, r) => a + r.marketing, 0));
    const revenue = r1(rows.reduce((a, r) => a + r.revenue, 0));
    const ac = p.attack && p.attack.teamId !== p.teamId ? attackCost : 0;
    teams[p.teamId] = {
      teamId: p.teamId, showCost, marketing, attackCost: ac, revenue, viewers: revenue,
      roundTotal: r1(revenue - showCost - marketing - ac),
    };
  }

  return { slotResults, teams };
}
