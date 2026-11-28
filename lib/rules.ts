import { GENRE_CODES, SLOT_CODES, type Rules, type SlotCode } from "./constants";
import type { PlanSlot } from "./scoring";

export interface PlanDraft {
  slots: Record<SlotCode, PlanSlot>;
  attack: { teamId: string; slot: SlotCode } | null;
}

export function planCost(plan: PlanDraft, rules: Rules): number {
  let total = 0;
  for (const s of SLOT_CODES) {
    const ps = plan.slots[s];
    if (ps?.genre) total += rules.slot_config[s].cost + (ps.marketing || 0);
  }
  if (plan.attack) total += rules.attack_cost;
  return total;
}

/** Cost of the N cheapest slots: below this cash, the minimum-shows rule is waived. */
export function minShowsWaiverThreshold(rules: Rules): number {
  const costs = SLOT_CODES.map((s) => rules.slot_config[s].cost).sort((a, b) => a - b);
  return costs.slice(0, rules.min_real_shows).reduce((a, b) => a + b, 0);
}

export interface ValidateContext {
  rules: Rules;
  cash: number;
  myTeamId: string;
  validTargets: string[]; // other active teams in this game
}

/** Shared by client (live feedback) and server (enforcement). Returns null when valid. */
export function validatePlan(plan: PlanDraft, ctx: ValidateContext): string | null {
  const { rules } = ctx;
  for (const s of SLOT_CODES) {
    const ps = plan.slots?.[s];
    if (!ps) return `Missing the ${s} slot.`;
    if (ps.genre !== null && !(GENRE_CODES as readonly string[]).includes(ps.genre)) return `Unknown genre at ${s}.`;
    if (!Number.isInteger(ps.marketing) || ps.marketing < 0 || ps.marketing > rules.marketing_cap)
      return `Marketing at ${s} must be a whole number from 0 to ${rules.marketing_cap}.`;
    if (ps.genre === null && ps.marketing !== 0) return `No marketing on a Rerun (${s}).`;
  }
  const real = SLOT_CODES.filter((s) => plan.slots[s].genre !== null).length;
  if (real < rules.min_real_shows && ctx.cash >= minShowsWaiverThreshold(rules))
    return `Air at least ${rules.min_real_shows} real shows.`;
  if (plan.attack) {
    if (plan.attack.teamId === ctx.myTeamId) return "You can't attack yourself.";
    if (!ctx.validTargets.includes(plan.attack.teamId)) return "Pick a valid team to attack.";
    if (!(SLOT_CODES as readonly string[]).includes(plan.attack.slot)) return "Pick a slot to attack.";
  }
  const cost = planCost(plan, rules);
  if (cost > ctx.cash + 1e-9) return `This plan costs ₹${cost} Cr but you only have ₹${ctx.cash} Cr.`;
  return null;
}
