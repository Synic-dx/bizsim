import { DEFAULT_RULES, type Rules } from "./constants";

/** Client-safe copy of rulesOf() for components that have a game row. */
export function rulesOf(g: { start_cash: number; marketing_cap: number; attack_cost: number; min_real_shows: number; decide_seconds: number; slot_config: Rules["slot_config"] }): Rules {
  return {
    start_cash: Number(g.start_cash),
    marketing_cap: g.marketing_cap,
    attack_cost: Number(g.attack_cost),
    min_real_shows: g.min_real_shows,
    decide_seconds: g.decide_seconds,
    slot_config: { ...DEFAULT_RULES.slot_config, ...g.slot_config },
  };
}
