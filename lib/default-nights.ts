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
 * Index = round number (0 = practice). Designed to play well:
 * - many events name a time, so they only lift that slot: read carefully, plan per slot;
 * - some nights have one huge obvious event (a trap: everyone crowds it);
 * - bad news for a genre steers teams away, which can leave a bargain behind;
 * - every round moves at least 4 of the 6 genres, and no two rounds look alike.
 */
export const NIGHTS: Night[] = [
  // 0 · practice: simple and readable
  {
    flashes: [
      { text: "Monsoon rains keep everyone indoors tonight", effects: { COMEDY: 6, REALITY: 5, SPORTS: -5 } },
      { text: "Local derby kicks off at 8 PM", at: { "8PM": { SPORTS: 14 } } },
      { text: "Evening bulletin: the ministry scandal deepens", at: { "7PM": { NEWS: 10 } } },
    ],
  },
  // 1 · news night, but the late slot belongs to comedy
  {
    flashes: [
      { text: "Election results day: the final result is expected around 9 PM", effects: { NEWS: 8 }, at: { "9PM": { NEWS: 14 } } },
      { text: "Comedians roast the candidates in a late-night special", at: { "10PM": { COMEDY: 16 } } },
      { text: "Cricket stadiums closed for polling day", effects: { SPORTS: -8 } },
      { text: "Reality star joins the campaign trail", effects: { REALITY: 5 } },
    ],
  },
  // 2 · the obvious trap: everyone will pile into Sports
  {
    flashes: [
      { text: "Cricket World Cup final: first ball at 8 PM", at: { "7PM": { SPORTS: 6 }, "8PM": { SPORTS: 24 }, "9PM": { SPORTS: 22 } } },
      { text: "Streets empty as the whole country watches", effects: { NEWS: -4, REALITY: -4, CRIME: -3 } },
      { text: "Documentary on the captain airs at 10 PM", at: { "10PM": { DOCU: 12, SPORTS: 6 } } },
    ],
  },
  // 3 · reality all night, a comedy window, crime in trouble
  {
    flashes: [
      { text: "Reality show finale leaks online this afternoon", effects: { REALITY: 12 } },
      { text: "Stock market crash wipes out savings", effects: { NEWS: 6 }, at: { "7PM": { NEWS: 6 } } },
      { text: "Viral stand-up special drops at 9 PM", at: { "9PM": { COMEDY: 16 } } },
      { text: "Crime series pulled after a controversy", effects: { CRIME: -8 } },
    ],
  },
  // 4 · a quiet night: the edge is in the details
  {
    flashes: [
      { text: "Light rain: families stay home after dinner", effects: { COMEDY: 5, REALITY: 4 } },
      { text: "Midweek league match at 9 PM", at: { "9PM": { SPORTS: 9 } } },
      { text: "Wildlife series premieres at 10 PM", at: { "10PM": { DOCU: 12 } } },
      { text: "Long commutes: most people miss the early news", at: { "7PM": { NEWS: -8, REALITY: 4 } } },
    ],
  },
  // 5 · last round before half-time: crime surges, sport collapses
  {
    flashes: [
      { text: "True crime docuseries goes viral", effects: { CRIME: 10, DOCU: 6 } },
      { text: "Celebrity breakup trends all day", effects: { REALITY: 8 } },
      { text: "Heatwave alert: matches called off, everyone told to stay indoors", effects: { COMEDY: 4, SPORTS: -8 } },
    ],
  },
  // 6 · three different events, three different slots
  {
    flashes: [
      { text: "Budget announced at 7 PM: big tax changes", at: { "7PM": { NEWS: 16, COMEDY: -4 } } },
      { text: "Dating show contestant caught in a scandal", effects: { REALITY: 10, NEWS: 3 } },
      { text: "Space mission launches at 10 PM", at: { "10PM": { DOCU: 18 } } },
      { text: "Olympic trials run all evening", effects: { SPORTS: 6 } },
    ],
  },
  // 7 · comedy everywhere: a crowded genre, with crime as the quiet bargain at 9
  {
    flashes: [
      { text: "Comedy festival weekend begins", effects: { COMEDY: 12 } },
      { text: "Verdict in the courtroom drama of the decade, due at 9 PM", at: { "9PM": { CRIME: 16, NEWS: 6 } } },
      { text: "Rain stops play across the league", effects: { SPORTS: -10, DOCU: 4 } },
    ],
  },
  // 8 · breaking news night
  {
    flashes: [
      { text: "Cyclone warning for the coast: live updates all night", effects: { NEWS: 12, SPORTS: -6 } },
      { text: "Film awards on the red carpet from 8 PM", at: { "8PM": { REALITY: 14, COMEDY: 4 } } },
      { text: "Detective drama returns for season two at 10 PM", at: { "10PM": { CRIME: 14 } } },
    ],
  },
  // 9 · sport is back, but only early
  {
    flashes: [
      { text: "Football transfer deadline closes at 8 PM", at: { "7PM": { SPORTS: 10, NEWS: 4 }, "8PM": { SPORTS: 12 } } },
      { text: "Reality villain returns to the house", effects: { REALITY: 10 } },
      { text: "Beloved sitcom's reunion episode airs at 9 PM", at: { "9PM": { COMEDY: 18, REALITY: -4 } } },
      { text: "Ancient city found under the desert", effects: { DOCU: 6, CRIME: -4 } },
    ],
  },
  // 10 · finale: everything at once
  {
    flashes: [
      { text: "Festival night: families together at home", effects: { COMEDY: 8, REALITY: 6 } },
      { text: "Kabaddi league final at 8 PM", at: { "8PM": { SPORTS: 18 } } },
      { text: "Exit polls leak a day early", effects: { NEWS: 8 }, at: { "7PM": { NEWS: 6 } } },
      { text: "Serial-killer podcast hits number one", effects: { CRIME: 8, DOCU: -3 } },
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
