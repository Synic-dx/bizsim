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
  marketing_cap: 40,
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
  ratings: "Ratings drop",
  deciding: "Deciding",
  locked: "Locked",
  revealing: "Reveal",
  results: "Results",
  halftime: "Half-time",
  finished: "Final",
};

export type Ratings = Record<SlotCode, Record<GenreCode, number>>;

/** Game length: a practice round (0) plus TOTAL_ROUNDS scored rounds, half-time after HALFTIME_AFTER. */
export const TOTAL_ROUNDS = 14;
export const HALFTIME_AFTER = 7;
export const ROUND_NOS = Array.from({ length: TOTAL_ROUNDS + 1 }, (_, i) => i); // 0..14
export const PLAY_ROUNDS = ROUND_NOS.slice(1); // 1..14
export const roundName = (n: number) => (n === 0 ? "Practice" : `Round ${n}`);

// args in the sheet's column order: News, Reality, Comedy, Sports, Crime Drama, Documentary
const mix = (news: number, reality: number, comedy: number, sports: number, crime: number, docu: number): Record<GenreCode, number> => ({
  CRIME: crime, REALITY: reality, NEWS: news, COMEDY: comedy, SPORTS: sports, DOCU: docu,
});

/**
 * "TV Viewership, Balanced" sheet: 8 nights, viewers out of 10,000 per slot,
 * stored as whole percents. SHEET_NIGHTS[0] is the sheet's Night 1.
 */
const SHEET_NIGHTS: Ratings[] = [
  { "7PM": mix(24, 19, 17, 15, 14, 11), "8PM": mix(11, 22, 20, 18, 16, 13), "9PM": mix(15, 14, 11, 23, 19, 18), "10PM": mix(18, 17, 13, 11, 21, 20) },
  { "7PM": mix(11, 24, 19, 17, 15, 14), "8PM": mix(13, 11, 22, 20, 18, 16), "9PM": mix(18, 15, 14, 11, 23, 19), "10PM": mix(20, 18, 17, 13, 11, 21) },
  { "7PM": mix(24, 19, 17, 15, 14, 11), "8PM": mix(13, 11, 22, 20, 18, 16), "9PM": mix(15, 14, 11, 23, 19, 18), "10PM": mix(20, 18, 17, 13, 11, 21) },
  { "7PM": mix(24, 19, 17, 15, 14, 11), "8PM": mix(11, 22, 20, 18, 16, 13), "9PM": mix(14, 11, 23, 19, 18, 15), "10PM": mix(18, 17, 13, 11, 21, 20) },
  { "7PM": mix(11, 24, 19, 17, 15, 14), "8PM": mix(16, 13, 11, 22, 20, 18), "9PM": mix(18, 15, 14, 11, 23, 19), "10PM": mix(20, 18, 17, 13, 11, 21) },
  { "7PM": mix(24, 19, 17, 15, 14, 11), "8PM": mix(13, 11, 22, 20, 18, 16), "9PM": mix(18, 15, 14, 11, 23, 19), "10PM": mix(20, 18, 17, 13, 11, 21) },
  { "7PM": mix(24, 19, 17, 15, 14, 11), "8PM": mix(11, 22, 20, 18, 16, 13), "9PM": mix(15, 14, 11, 23, 19, 18), "10PM": mix(20, 18, 17, 13, 11, 21) },
  { "7PM": mix(11, 24, 19, 17, 15, 14), "8PM": mix(13, 11, 22, 20, 18, 16), "9PM": mix(15, 14, 11, 23, 19, 18), "10PM": mix(18, 17, 13, 11, 21, 20) },
];

/**
 * Default ratings loaded into every new game, indexed by round number.
 * Practice = sheet Night 1; Rounds 1-7 = Nights 2-8; Rounds 8-14 cycle Nights 2-8 again.
 */
export const SAMPLE_NIGHTS: { headline: string; spike: GenreCode | null; ratings: Ratings }[] = ROUND_NOS.map((n) => ({
  headline: n === 0 ? "Practice night" : `Night ${n}`,
  spike: null,
  ratings: SHEET_NIGHTS[n === 0 ? 0 : 1 + ((n - 1) % (SHEET_NIGHTS.length - 1))],
}));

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
