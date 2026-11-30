/**
 * Default rounds: "what's going on" events and the genre shares they produce.
 *
 * SERVER ONLY. Never import this from a client component: the shares are secret until
 * the reveal, and anything a client component imports ends up in the browser bundle.
 * (No `import "server-only"` here only because the unit tests import it directly.)
 *
 * How the shares are made: start from the public "normal night" (every genre 15%, the
 * slot's favourite +10, i.e. 25%); each event nudges genres up or down in round numbers (in every
 * slot, or only in the slots it names). Nudges are zero-sum, so the result is exact; the
 * clamp + normalise step below only matters for hand-made data that doesn't add up.
 */
import { GENRE_CODES, ROUND_NOS, SLOT_CODES, normalNight, type GenreCode, type Ratings, type SlotCode } from "./constants";

type Effects = Partial<Record<GenreCode, number>>;
/** effects apply to every slot; `at` adds extra nudges to specific slots (events that name a time). */
export interface Flash { text: string; effects?: Effects; at?: Partial<Record<SlotCode, Effects>> }
export interface Night { flashes: Flash[] }

/** Total nudge an event gives a genre in a slot. */
function nudge(f: Flash, s: SlotCode, g: GenreCode) {
  return (f.effects?.[g] ?? 0) + (f.at?.[s]?.[g] ?? 0);
}

/** A normal night (public): every genre 15%, each slot's favourite +10 (25%). */
const BASE = normalNight();

/**
 * Keyed by round number: -1 and 0 are the two practice rounds, 1..7 the real game.
 * Each night has 1-2 themes, and the themes tell the truth. Every nudge is zero-sum in round
 * numbers (a big theme is +20, a smaller one +10 or +15, losers -5), so the shares are exactly
 * "normal night + nudges" and players can estimate them in their heads.
 */
export const NIGHTS: Record<number, Night> = {
  // practice 1 · one simple theme that moves every slot
  [-1]: {
    flashes: [
      { text: "Monsoon keeps everyone at home: comedy marathons on every couch", effects: { COMEDY: 10, REALITY: 5, SPORTS: -10, NEWS: -5 } },
    ],
  },
  // practice 2 · events that name a time only move that slot
  0: {
    flashes: [
      { text: "Local derby kicks off at 8 PM", at: { "8PM": { SPORTS: 15, CRIME: -5, DOCU: -5, REALITY: -5 } } },
      { text: "Ministry scandal: special bulletin at 7 PM", at: { "7PM": { NEWS: 10, COMEDY: -5, REALITY: -5 } } },
    ],
  },
  // 1 · the opener: one clear story
  1: {
    flashes: [
      { text: "Election results day: the whole country waits for the final count", effects: { NEWS: 20, REALITY: -5, SPORTS: -5, CRIME: -5, DOCU: -5 } },
    ],
  },
  // 2 · the biggest night in sport, plus a late twist for Docu
  2: {
    flashes: [
      { text: "Cricket World Cup final tonight", effects: { SPORTS: 20, REALITY: -5, CRIME: -5, DOCU: -5, COMEDY: -5 } },
      { text: "The captain's life-story documentary airs at 10 PM", at: { "10PM": { DOCU: 10, NEWS: -5, COMEDY: -5 } } },
    ],
  },
  // 3
  3: {
    flashes: [
      { text: "National comedy festival opens: every big comedian in one weekend", effects: { COMEDY: 20, NEWS: -5, CRIME: -5, DOCU: -5, SPORTS: -5 } },
    ],
  },
  // 4 · last round before half-time
  4: {
    flashes: [
      { text: "Moon landing documentary special: never-seen footage tonight", effects: { DOCU: 20, REALITY: -5, CRIME: -5, COMEDY: -5, SPORTS: -5 } },
    ],
  },
  // 5 · two stories pulling different ways
  5: {
    flashes: [
      { text: "Olympics opening week: medal events all evening", effects: { SPORTS: 15, CRIME: -5, COMEDY: -5, NEWS: -5 } },
      { text: "Dating show star caught in a cheating scandal", effects: { REALITY: 10, DOCU: -5, NEWS: -5 } },
    ],
  },
  // 6
  6: {
    flashes: [
      { text: "Murder-mystery series reveals the killer tonight", effects: { CRIME: 20, COMEDY: -5, SPORTS: -5, REALITY: -5, DOCU: -5 } },
    ],
  },
  // 7 · finale: everything at once
  7: {
    flashes: [
      { text: "Festival night: families together at home", effects: { COMEDY: 10, REALITY: 10, CRIME: -5, NEWS: -5, DOCU: -5, SPORTS: -5 } },
      { text: "Kabaddi league final from 8 PM", at: { "8PM": { SPORTS: 15, CRIME: -5, DOCU: -5, NEWS: -5 }, "9PM": { SPORTS: 15, CRIME: -5, DOCU: -5, NEWS: -5 } } },
    ],
  },
};

/** Base profile + event nudges, clamped and rounded to whole percents totalling 100. */
export function sharesFor(night: Night): Ratings {
  const out = {} as Ratings;
  for (const s of SLOT_CODES) {
    const raw = GENRE_CODES.map((g) => Math.max(3, BASE[s][g] + night.flashes.reduce((a, f) => a + nudge(f, s, g), 0)));
    const total = raw.reduce((a, b) => a + b, 0);
    const exact = raw.map((v) => (v / total) * 100);
    const floor = exact.map(Math.floor);
    let left = 100 - floor.reduce((a, b) => a + b, 0);
    // largest remainder: hand out the last few points to the biggest fractions
    const order = exact.map((v, i) => [v - Math.floor(v), i] as const).sort((a, b) => b[0] - a[0]);
    for (const [, i] of order) {
      if (left <= 0) break;
      floor[i]++;
      left--;
    }
    out[s] = Object.fromEntries(GENRE_CODES.map((g, i) => [g, floor[i]])) as Record<GenreCode, number>;
  }
  return out;
}

/** The genre the events push hardest across the night (shown to admins as the round's "spike"). */
export function spikeFor(night: Night): GenreCode | null {
  let best: GenreCode | null = null;
  let max = 0;
  for (const g of GENRE_CODES) {
    const d = SLOT_CODES.reduce((sum, s) => sum + night.flashes.reduce((a, f) => a + nudge(f, s, g), 0), 0);
    if (d > max) { max = d; best = g; }
  }
  return best;
}

/** Events are stored in rounds.headline, one per line. */
export const joinFlashes = (n: Night) => n.flashes.map((f) => f.text).join("\n");

export type DefaultNight = { headline: string; spike: GenreCode | null; ratings: Ratings };
/** Keyed by round number (-1, 0 practice; 1..7 real). */
export const DEFAULT_NIGHTS: Record<number, DefaultNight> = Object.fromEntries(
  ROUND_NOS.map((n) => [n, { headline: joinFlashes(NIGHTS[n]), spike: spikeFor(NIGHTS[n]), ratings: sharesFor(NIGHTS[n]) }]),
);
