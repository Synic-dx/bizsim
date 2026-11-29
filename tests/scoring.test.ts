import { describe, expect, it } from "vitest";
import { DEFAULT_RULES, GENRE_CODES, SAMPLE_NIGHTS, SLOT_CODES, emptyRatings, type GenreCode, type SlotCode } from "@/lib/constants";
import { rerunPlan, scoreRound, type TeamPlan } from "@/lib/scoring";

const cfg = DEFAULT_RULES.slot_config;

function plan(teamId: string, slots: Partial<Record<SlotCode, [GenreCode, number]>>, attack: TeamPlan["attack"] = null): TeamPlan {
  const p = rerunPlan(teamId);
  for (const [s, v] of Object.entries(slots)) p.slots[s as SlotCode] = { genre: v![0], marketing: v![1] };
  p.attack = attack;
  return p;
}

function ratingsWith(slot: SlotCode, pcts: Partial<Record<GenreCode, number>>) {
  const r = emptyRatings();
  Object.assign(r[slot], pcts);
  return r;
}

function slotProfit(res: ReturnType<typeof scoreRound>, team: string, slot: SlotCode) {
  return res.slotResults.find((r) => r.teamId === team && r.slot === slot)!;
}

describe("Part A §2: 7 PM News alone", () => {
  it("earns 48 - 8 = 40", () => {
    const res = scoreRound({
      slotConfig: cfg, ratings: ratingsWith("7PM", { NEWS: 40, CRIME: 60 }),
      plans: [plan("A", { "7PM": ["NEWS", 0] })], teamIds: ["A"], attackCost: 12,
    });
    expect(slotProfit(res, "A", "7PM").profit).toBe(40);
  });
});

describe("Part A §3 Choice 1: 9 PM Crime Drama crowding", () => {
  const ratings = ratingsWith("9PM", { CRIME: 60, COMEDY: 20, NEWS: 20 });
  const run = (n: number) => {
    const ids = Array.from({ length: n }, (_, i) => `T${i}`);
    return scoreRound({ slotConfig: cfg, ratings, plans: ids.map((id) => plan(id, { "9PM": ["CRIME", 0] })), teamIds: ids, attackCost: 12 });
  };
  it("alone: 108 - 20 = 88", () => expect(slotProfit(run(1), "T0", "9PM").profit).toBe(88));
  it("2 teams: 54 - 20 = 34", () => expect(slotProfit(run(2), "T0", "9PM").profit).toBe(34));
  it("4 teams: 27 - 20 = 7", () => expect(slotProfit(run(4), "T0", "9PM").profit).toBe(7));
  it("9 teams: 12 - 20 = -8", () => expect(slotProfit(run(9), "T0", "9PM").profit).toBe(-8));
  it("Comedy alone: 36 - 20 = 16", () => {
    const res = scoreRound({ slotConfig: cfg, ratings, plans: [plan("X", { "9PM": ["COMEDY", 0] })], teamIds: ["X"], attackCost: 12 });
    expect(slotProfit(res, "X", "9PM").profit).toBe(16);
  });
});

describe("Part A §3 Choice 2: marketing table (8 PM Crime, 144 viewers)", () => {
  const ratings = ratingsWith("8PM", { CRIME: 60, COMEDY: 40 });
  const duel = (me: number, rival: number) =>
    scoreRound({
      slotConfig: cfg, ratings, attackCost: 12, teamIds: ["ME", "RIVAL"],
      plans: [plan("ME", { "8PM": ["CRIME", me] }), plan("RIVAL", { "8PM": ["CRIME", rival] })],
    });
  it("9 vs 3 → 57 / 15", () => {
    const r = duel(9, 3);
    expect([slotProfit(r, "ME", "8PM").profit, slotProfit(r, "RIVAL", "8PM").profit]).toEqual([57, 15]);
  });
  it("9 vs 0 → 81 / -6", () => {
    const r = duel(9, 0);
    expect([slotProfit(r, "ME", "8PM").profit, slotProfit(r, "RIVAL", "8PM").profit]).toEqual([81, -6]);
  });
  it("0 vs 0 → 42 / 42", () => {
    const r = duel(0, 0);
    expect([slotProfit(r, "ME", "8PM").profit, slotProfit(r, "RIVAL", "8PM").profit]).toEqual([42, 42]);
  });
  it("9 vs 9 → 33 / 33", () => {
    const r = duel(9, 9);
    expect([slotProfit(r, "ME", "8PM").profit, slotProfit(r, "RIVAL", "8PM").profit]).toEqual([33, 33]);
  });
  it("alone with 9 → 105 (marketing wasted)", () => {
    const r = scoreRound({ slotConfig: cfg, ratings, attackCost: 12, teamIds: ["ME"], plans: [plan("ME", { "8PM": ["CRIME", 9] })] });
    expect(slotProfit(r, "ME", "8PM").profit).toBe(105);
  });
  it("3 channels 8:4:0 → viewers 80 / 48 / 16", () => {
    const r = scoreRound({
      slotConfig: cfg, ratings, attackCost: 12, teamIds: ["ME", "B", "C"],
      plans: [plan("ME", { "8PM": ["CRIME", 8] }), plan("B", { "8PM": ["CRIME", 4] }), plan("C", { "8PM": ["CRIME", 0] })],
    });
    expect(["ME", "B", "C"].map((t) => slotProfit(r, t, "8PM").viewers)).toEqual([80, 48, 16]);
  });
});

describe("Part A §3 Choice 3: attacks", () => {
  it("halves the rival's viewers; attacker pays 12 and gains nothing", () => {
    const ratings = ratingsWith("9PM", { CRIME: 45, NEWS: 55 }); // 81 crime viewers, 99 news
    const r = scoreRound({
      slotConfig: cfg, ratings, attackCost: 12, teamIds: ["RIVAL", "ME"],
      plans: [plan("RIVAL", { "9PM": ["CRIME", 0] }), plan("ME", { "9PM": ["NEWS", 0] }, { teamId: "RIVAL", slot: "9PM" })],
    });
    expect(slotProfit(r, "RIVAL", "9PM").viewers).toBe(40.5);
    expect(slotProfit(r, "ME", "9PM").viewers).toBe(99);
    expect(r.teams.ME.attackCost).toBe(12);
  });
  it("attack on a Rerun is wasted but still paid", () => {
    const r = scoreRound({
      slotConfig: cfg, ratings: ratingsWith("7PM", { NEWS: 100 }), attackCost: 12, teamIds: ["A", "B"],
      plans: [plan("A", { "7PM": ["NEWS", 0] }, { teamId: "B", slot: "8PM" })],
    });
    expect(r.teams.A.roundTotal).toBe(120 - 8 - 12);
    expect(r.teams.B.roundTotal).toBe(0);
  });
  it("two attackers on the same slot halve only once, both pay", () => {
    const r = scoreRound({
      slotConfig: cfg, ratings: ratingsWith("10PM", { DOCU: 100 }), attackCost: 12, teamIds: ["T", "X", "Y"],
      plans: [
        plan("T", { "10PM": ["DOCU", 0] }),
        plan("X", {}, { teamId: "T", slot: "10PM" }),
        plan("Y", {}, { teamId: "T", slot: "10PM" }),
      ],
    });
    expect(slotProfit(r, "T", "10PM").viewers).toBe(30);
    expect(slotProfit(r, "T", "10PM").attackedBy.sort()).toEqual(["X", "Y"]);
    expect(r.teams.X.roundTotal).toBe(-12);
    expect(r.teams.Y.roundTotal).toBe(-12);
  });
});

describe("Part A §5: worked example (cricket final, 8 PM)", () => {
  it("A = 9, B = 15, D = 6", () => {
    const r = scoreRound({
      slotConfig: cfg, ratings: ratingsWith("8PM", { SPORTS: 60, COMEDY: 15, NEWS: 25 }), attackCost: 12,
      teamIds: ["A", "B", "C", "D"],
      plans: [
        plan("A", { "8PM": ["SPORTS", 9] }),
        plan("B", { "8PM": ["SPORTS", 3] }),
        plan("C", {}, { teamId: "A", slot: "8PM" }),
        plan("D", { "8PM": ["COMEDY", 0] }),
      ],
    });
    expect(slotProfit(r, "A", "8PM").viewersBeforeAttack).toBe(96);
    expect(slotProfit(r, "A", "8PM").profit).toBe(9);
    expect(slotProfit(r, "B", "8PM").profit).toBe(15);
    expect(slotProfit(r, "D", "8PM").profit).toBe(6);
  });
});

describe("edge cases", () => {
  it("a team with no plan airs Reruns, earns and spends nothing", () => {
    const r = scoreRound({ slotConfig: cfg, ratings: SAMPLE_NIGHTS[1].ratings, attackCost: 12, teamIds: ["GHOST"], plans: [] });
    expect(r.teams.GHOST.roundTotal).toBe(0);
    expect(r.slotResults.filter((x) => x.teamId === "GHOST")).toHaveLength(4);
  });
  it("a genre nobody airs pays out nothing", () => {
    const r = scoreRound({
      slotConfig: cfg, ratings: ratingsWith("7PM", { NEWS: 50, SPORTS: 50 }), attackCost: 12, teamIds: ["A"],
      plans: [plan("A", { "7PM": ["NEWS", 0] })],
    });
    expect(r.teams.A.revenue).toBe(60);
  });
  it("shares never add up to more than the genre's total", () => {
    const ids = ["A", "B", "C"];
    const r = scoreRound({
      slotConfig: cfg, ratings: ratingsWith("7PM", { NEWS: 35, CRIME: 65 }), attackCost: 12, teamIds: ids,
      plans: [plan("A", { "7PM": ["NEWS", 7] }), plan("B", { "7PM": ["NEWS", 3] }), plan("C", { "7PM": ["NEWS", 1] })],
    });
    const total = ids.reduce((a, id) => a + slotProfit(r, id, "7PM").viewers, 0);
    expect(total).toBeLessThanOrEqual(42);
  });
  it("everyone attacked", () => {
    const r = scoreRound({
      slotConfig: cfg, ratings: ratingsWith("7PM", { NEWS: 100 }), attackCost: 12, teamIds: ["A", "B"],
      plans: [plan("A", { "7PM": ["NEWS", 0] }, { teamId: "B", slot: "7PM" }), plan("B", { "7PM": ["NEWS", 0] }, { teamId: "A", slot: "7PM" })],
    });
    expect(slotProfit(r, "A", "7PM").viewers).toBe(30);
    expect(slotProfit(r, "B", "7PM").viewers).toBe(30);
  });
  it("default nights: practice + 14 rounds, every slot sums to 100 in whole percents", () => {
    expect(SAMPLE_NIGHTS).toHaveLength(15);
    for (const n of SAMPLE_NIGHTS)
      for (const s of SLOT_CODES) {
        const vals = GENRE_CODES.map((g) => n.ratings[s][g]);
        expect(vals.reduce((a, b) => a + b, 0)).toBe(100);
        expect(vals.every((v) => Number.isInteger(v) && v >= 0)).toBe(true);
      }
  });
});

describe("default nights match the balanced viewership sheet", () => {
  it("practice = sheet Night 1, Rounds 1-7 = Nights 2-8, Rounds 8-14 cycle Nights 2-8", () => {
    expect(SAMPLE_NIGHTS[8].ratings).toEqual(SAMPLE_NIGHTS[1].ratings);
    expect(SAMPLE_NIGHTS[14].ratings).toEqual(SAMPLE_NIGHTS[7].ratings);
    expect(SAMPLE_NIGHTS[7].ratings["10PM"]).toEqual({ NEWS: 18, REALITY: 17, COMEDY: 13, SPORTS: 11, CRIME: 21, DOCU: 20 });
    expect(SAMPLE_NIGHTS[0].ratings["7PM"]).toEqual({ NEWS: 24, REALITY: 19, COMEDY: 17, SPORTS: 15, CRIME: 14, DOCU: 11 });
    expect(SAMPLE_NIGHTS[1].ratings["7PM"]).toEqual({ NEWS: 11, REALITY: 24, COMEDY: 19, SPORTS: 17, CRIME: 15, DOCU: 14 });
    expect(SAMPLE_NIGHTS[3].ratings["9PM"]).toEqual({ NEWS: 14, REALITY: 11, COMEDY: 23, SPORTS: 19, CRIME: 18, DOCU: 15 });
    expect(SAMPLE_NIGHTS[4].ratings["8PM"]).toEqual({ NEWS: 16, REALITY: 13, COMEDY: 11, SPORTS: 22, CRIME: 20, DOCU: 18 });
    expect(SAMPLE_NIGHTS[6].ratings["10PM"]).toEqual({ NEWS: 20, REALITY: 18, COMEDY: 17, SPORTS: 13, CRIME: 11, DOCU: 21 });
  });
  it("scores cleanly with whole-percent shares (24% of 120 = 28.8 viewers)", () => {
    const r = scoreRound({
      slotConfig: cfg, ratings: SAMPLE_NIGHTS[0].ratings, attackCost: 12, teamIds: ["A"],
      plans: [plan("A", { "7PM": ["NEWS", 0] })],
    });
    expect(r.slotResults.find((x) => x.teamId === "A" && x.slot === "7PM")!.viewers).toBe(28.8);
  });
});
