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
  decide_seconds: 480,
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

/** Sample themed nights from Part A §6. Admins can load these then tweak. */
export const SAMPLE_NIGHTS: { headline: string; spike: GenreCode | null; ratings: Ratings }[] = [
  {
    headline: "Practice night: Pilot episode",
    spike: null,
    ratings: {
      "7PM": { CRIME: 15, REALITY: 20, NEWS: 30, COMEDY: 15, SPORTS: 10, DOCU: 10 },
      "8PM": { CRIME: 25, REALITY: 20, NEWS: 15, COMEDY: 20, SPORTS: 15, DOCU: 5 },
      "9PM": { CRIME: 30, REALITY: 15, NEWS: 10, COMEDY: 20, SPORTS: 15, DOCU: 10 },
      "10PM": { CRIME: 20, REALITY: 10, NEWS: 20, COMEDY: 15, SPORTS: 10, DOCU: 25 },
    },
  },
  {
    headline: "Season premiere week",
    spike: null,
    ratings: {
      "7PM": { CRIME: 10, REALITY: 20, NEWS: 30, COMEDY: 20, SPORTS: 10, DOCU: 10 },
      "8PM": { CRIME: 25, REALITY: 25, NEWS: 10, COMEDY: 20, SPORTS: 15, DOCU: 5 },
      "9PM": { CRIME: 30, REALITY: 15, NEWS: 10, COMEDY: 15, SPORTS: 20, DOCU: 10 },
      "10PM": { CRIME: 25, REALITY: 10, NEWS: 20, COMEDY: 15, SPORTS: 5, DOCU: 25 },
    },
  },
  {
    headline: "Election results day",
    spike: "NEWS",
    ratings: {
      "7PM": { CRIME: 5, REALITY: 10, NEWS: 55, COMEDY: 15, SPORTS: 10, DOCU: 5 },
      "8PM": { CRIME: 10, REALITY: 10, NEWS: 50, COMEDY: 15, SPORTS: 10, DOCU: 5 },
      "9PM": { CRIME: 15, REALITY: 10, NEWS: 45, COMEDY: 15, SPORTS: 10, DOCU: 5 },
      "10PM": { CRIME: 10, REALITY: 5, NEWS: 50, COMEDY: 15, SPORTS: 5, DOCU: 15 },
    },
  },
  {
    headline: "Cricket World Cup final",
    spike: "SPORTS",
    ratings: {
      "7PM": { CRIME: 10, REALITY: 10, NEWS: 20, COMEDY: 10, SPORTS: 45, DOCU: 5 },
      "8PM": { CRIME: 10, REALITY: 5, NEWS: 5, COMEDY: 15, SPORTS: 60, DOCU: 5 },
      "9PM": { CRIME: 10, REALITY: 5, NEWS: 10, COMEDY: 10, SPORTS: 60, DOCU: 5 },
      "10PM": { CRIME: 15, REALITY: 5, NEWS: 25, COMEDY: 15, SPORTS: 30, DOCU: 10 },
    },
  },
  {
    headline: "Reality show finale leaks online",
    spike: "REALITY",
    ratings: {
      "7PM": { CRIME: 10, REALITY: 40, NEWS: 20, COMEDY: 15, SPORTS: 10, DOCU: 5 },
      "8PM": { CRIME: 15, REALITY: 50, NEWS: 5, COMEDY: 15, SPORTS: 10, DOCU: 5 },
      "9PM": { CRIME: 15, REALITY: 45, NEWS: 5, COMEDY: 15, SPORTS: 10, DOCU: 10 },
      "10PM": { CRIME: 15, REALITY: 30, NEWS: 15, COMEDY: 15, SPORTS: 5, DOCU: 20 },
    },
  },
  {
    headline: "True crime docuseries goes viral",
    spike: "CRIME",
    ratings: {
      "7PM": { CRIME: 35, REALITY: 15, NEWS: 20, COMEDY: 10, SPORTS: 10, DOCU: 10 },
      "8PM": { CRIME: 50, REALITY: 15, NEWS: 5, COMEDY: 10, SPORTS: 10, DOCU: 10 },
      "9PM": { CRIME: 55, REALITY: 10, NEWS: 5, COMEDY: 10, SPORTS: 5, DOCU: 15 },
      "10PM": { CRIME: 40, REALITY: 5, NEWS: 10, COMEDY: 10, SPORTS: 5, DOCU: 30 },
    },
  },
  {
    headline: "Comedy festival weekend",
    spike: "COMEDY",
    ratings: {
      "7PM": { CRIME: 10, REALITY: 15, NEWS: 20, COMEDY: 40, SPORTS: 10, DOCU: 5 },
      "8PM": { CRIME: 15, REALITY: 15, NEWS: 5, COMEDY: 50, SPORTS: 10, DOCU: 5 },
      "9PM": { CRIME: 15, REALITY: 10, NEWS: 5, COMEDY: 55, SPORTS: 10, DOCU: 5 },
      "10PM": { CRIME: 15, REALITY: 5, NEWS: 15, COMEDY: 40, SPORTS: 5, DOCU: 20 },
    },
  },
];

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
