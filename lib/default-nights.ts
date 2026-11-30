/**
 * Default rounds: "what's going on" events and the genre shares they produce.
 *
 * SERVER ONLY. Never import this from a client component: the shares are secret until
 * the reveal, and anything a client component imports ends up in the browser bundle.
 * (No `import "server-only"` here only because the unit tests import it directly.)
 *
 * How the shares are made: every slot has a base audience profile; each event nudges
 * some genres up or down (in every slot, or only in the slots it names); the result is
 * clamped and normalised to whole percents that total exactly 100. So the events really
 * are the clue to what viewers want.
 */
import { GENRE_CODES, ROUND_NOS, SLOT_CODES, type GenreCode, type Ratings, type SlotCode } from "./constants";

type Effects = Partial<Record<GenreCode, number>>;
/** effects apply to every slot; `at` adds extra nudges to specific slots (events that name a time). */
export interface Flash { text: string; effects?: Effects; at?: Partial<Record<SlotCode, Effects>> }
export interface Night { flashes: Flash[] }

/** Total nudge an event gives a genre in a slot. */
function nudge(f: Flash, s: SlotCode, g: GenreCode) {
  return (f.effects?.[g] ?? 0) + (f.at?.[s]?.[g] ?? 0);
}

/** Who watches each slot on an ordinary night (each row totals 100). */
const BASE: Record<SlotCode, Record<GenreCode, number>> = {
  "7PM": { NEWS: 24, REALITY: 18, COMEDY: 18, SPORTS: 14, CRIME: 12, DOCU: 14 },
  "8PM": { NEWS: 12, REALITY: 20, COMEDY: 18, SPORTS: 18, CRIME: 20, DOCU: 12 },
  "9PM": { NEWS: 12, REALITY: 16, COMEDY: 16, SPORTS: 18, CRIME: 24, DOCU: 14 },
  "10PM": { NEWS: 18, REALITY: 12, COMEDY: 16, SPORTS: 12, CRIME: 20, DOCU: 22 },
};

/**
 * Index = round number (0 = practice). Each night has 1-2 themes, and the themes tell the
 * truth: the genre a theme points at really is the one viewers want. Themes are strong and
 * move most genres (up and down), so nights differ a lot from each other.
 */
export const NIGHTS: Night[] = [
  // 0 · practice
  {
    flashes: [
      { text: "Monsoon washes out the weekend: everyone is stuck at home", effects: { COMEDY: 18, REALITY: 10, SPORTS: -10, NEWS: -4 } },
    ],
  },
  // 1
  {
    flashes: [
      { text: "Election results day: the whole country waits for the final count", effects: { NEWS: 28, COMEDY: 6, REALITY: -8, SPORTS: -8, CRIME: -6 } },
    ],
  },
  // 2
  {
    flashes: [
      { text: "Cricket World Cup final tonight", effects: { SPORTS: 32, NEWS: 4, REALITY: -8, CRIME: -8, DOCU: -6 } },
      { text: "The captain's life story premieres at 10 PM", at: { "10PM": { DOCU: 14 } } },
    ],
  },
  // 3
  {
    flashes: [
      { text: "Reality show grand finale: the winner is crowned tonight", effects: { REALITY: 28, COMEDY: 6, NEWS: -8, DOCU: -6, CRIME: -4 } },
    ],
  },
  // 4
  {
    flashes: [
      { text: "True crime docuseries takes over social media", effects: { CRIME: 24, DOCU: 14, COMEDY: -6, REALITY: -6, SPORTS: -4 } },
    ],
  },
  // 5
  {
    flashes: [
      { text: "Stock market crash wipes out savings", effects: { NEWS: 24, DOCU: 8, COMEDY: -8, REALITY: -6 } },
      { text: "Heatwave: all outdoor matches cancelled", effects: { SPORTS: -10, COMEDY: 6 } },
    ],
  },
  // 6
  {
    flashes: [
      { text: "National comedy festival opens: every big comedian in one weekend", effects: { COMEDY: 30, REALITY: 6, NEWS: -8, CRIME: -8, DOCU: -4 } },
    ],
  },
  // 7
  {
    flashes: [
      { text: "First crewed mission lands on the Moon", effects: { DOCU: 28, NEWS: 10, CRIME: -8, REALITY: -6, COMEDY: -4 } },
    ],
  },
  // 8
  {
    flashes: [
      { text: "Olympics opening week: medal events all evening", effects: { SPORTS: 24, DOCU: 8, CRIME: -6, REALITY: -6 } },
      { text: "Dating show star caught in a cheating scandal", effects: { REALITY: 14, NEWS: 4, COMEDY: -4 } },
    ],
  },
  // 9
  {
    flashes: [
      { text: "Verdict day in the murder trial of the decade", effects: { CRIME: 26, NEWS: 12, COMEDY: -8, SPORTS: -6, REALITY: -4 } },
    ],
  },
  // 10 · finale
  {
    flashes: [
      { text: "Festival night: families together at home", effects: { COMEDY: 16, REALITY: 16, CRIME: -10, NEWS: -6 } },
      { text: "Kabaddi league final from 8 PM", at: { "8PM": { SPORTS: 18 }, "9PM": { SPORTS: 14 } } },
    ],
  },
];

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

export const DEFAULT_NIGHTS: { headline: string; spike: GenreCode | null; ratings: Ratings }[] = ROUND_NOS.map((n) => ({
  headline: joinFlashes(NIGHTS[n]),
  spike: spikeFor(NIGHTS[n]),
  ratings: sharesFor(NIGHTS[n]),
}));
