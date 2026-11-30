export const SLOT_CODES = ["7PM", "8PM", "9PM", "10PM"] as const;
export type SlotCode = (typeof SLOT_CODES)[number];

export const GENRE_CODES = ["CRIME", "REALITY", "NEWS", "COMEDY", "SPORTS", "DOCU"] as const;
export type GenreCode = (typeof GENRE_CODES)[number];

export const GENRES: Record<GenreCode, { name: string; short: string; color: string }> = {
  CRIME: { name: "Crime Drama", short: "Crime", color: "var(--g-crime)" },
  REALITY: { name: "Reality", short: "Reality", color: "var(--g-reality)" },
  NEWS: { name: "News", short: "News", color: "var(--g-news)" },
  COMEDY: { name: "Comedy", short: "Comedy", color: "var(--g-comedy)" },
  SPORTS: { name: "Sports", short: "Sports", color: "var(--g-sports)" },
  DOCU: { name: "Documentary", short: "Docu", color: "var(--g-docu)" },
};

export const SLOT_LABEL: Record<SlotCode, string> = {
  "7PM": "7 PM",
  "8PM": "8 PM",
  "9PM": "9 PM",
  "10PM": "10 PM",
};

export type SlotConfig = Record<SlotCode, { viewers: number; cost: number }>;

export interface Rules {
  start_cash: number;
  marketing_cap: number;
  attack_cost: number;
  min_real_shows: number;
  decide_seconds: number;
  slot_config: SlotConfig;
}

export const DEFAULT_RULES: Rules = {
  start_cash: 200,
  marketing_cap: 20,
  attack_cost: 12,
  min_real_shows: 2,
  decide_seconds: 180,
  slot_config: {
    "7PM": { viewers: 120, cost: 8 },
    "8PM": { viewers: 240, cost: 30 },
    "9PM": { viewers: 180, cost: 20 },
    "10PM": { viewers: 60, cost: 3 },
  },
};

export type Phase =
  | "lobby"
  | "ratings"
  | "deciding"
  | "locked"
  | "revealing"
  | "results"
  | "halftime"
  | "finished";

export const PHASE_LABEL: Record<Phase, string> = {
  lobby: "Lobby",
  ratings: "What's on",
  deciding: "Deciding",
  locked: "Locked",
  revealing: "Reveal",
  results: "Results",
  halftime: "Half-time",
  finished: "Final",
};

export type Ratings = Record<SlotCode, Record<GenreCode, number>>;

/**
 * Game length: PRACTICE_ROUNDS practice rounds, numbered -1 and 0 (so real rounds keep 1..N),
 * then TOTAL_ROUNDS scored rounds, half-time after HALFTIME_AFTER.
 * Practice never counts: practice money is separate and the leaderboard only uses rounds >= 1.
 */
export const PRACTICE_ROUNDS = 2;
export const FIRST_ROUND = 1 - PRACTICE_ROUNDS; // -1
export const TOTAL_ROUNDS = 7;
export const HALFTIME_AFTER = 4;
export const ROUND_NOS = Array.from({ length: TOTAL_ROUNDS + PRACTICE_ROUNDS }, (_, i) => i + FIRST_ROUND); // -1..7
export const PLAY_ROUNDS = ROUND_NOS.filter((n) => n >= 1); // 1..7
export const isPractice = (n: number | null | undefined) => n !== null && n !== undefined && n <= 0;
/** 1 or 2 for the practice rounds. */
export const practiceNo = (n: number) => n - FIRST_ROUND + 1;
export const roundName = (n: number) => (isPractice(n) ? `Practice ${practiceNo(n)}` : `Round ${n}`);
/** Short label for round pickers: P1, P2, R1… */
export const roundShort = (n: number) => (isPractice(n) ? `P${practiceNo(n)}` : `R${n}`);

export function emptyRatings(): Ratings {
  const r = {} as Ratings;
  for (const s of SLOT_CODES) {
    r[s] = {} as Record<GenreCode, number>;
    for (const g of GENRE_CODES) r[s][g] = 0;
  }
  return r;
}

export const EVENT_NAME = "Business Simulation Game";
export const PARTNERS = ["Analytica", "Appl-i", "180DC", "Econom-i"] as const;

/** A round's "what's going on" items are stored one per line in rounds.headline. */
export function splitEvents(headline: string | null | undefined): string[] {
  return (headline ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
}

/**
 * The "normal night" players estimate from (public, easy to remember):
 * every genre 15%, and each slot's favourite genre gets +10 on top (25%). Events move shares up or down from here.
 */
export const NORMAL_SHARE = 15;
/** A slot's favourite genre gets this many extra points on a normal night (15 + 10 = 25%). */
export const FAVOURITE_BONUS = 10;
export const FAVOURITE_SHARE = NORMAL_SHARE + FAVOURITE_BONUS;
export const SLOT_FAVOURITE: Record<SlotCode, GenreCode> = { "7PM": "NEWS", "8PM": "SPORTS", "9PM": "CRIME", "10PM": "DOCU" };
export const normalNight = (): Ratings =>
  Object.fromEntries(
    SLOT_CODES.map((s) => [s, Object.fromEntries(GENRE_CODES.map((g) => [g, g === SLOT_FAVOURITE[s] ? FAVOURITE_SHARE : NORMAL_SHARE]))]),
  ) as Ratings;
