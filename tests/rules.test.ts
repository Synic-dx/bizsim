import { describe, expect, it } from "vitest";
import { DEFAULT_RULES } from "@/lib/constants";
import { minShowsWaiverThreshold, planCost, validatePlan, type PlanDraft } from "@/lib/rules";
import { rerunPlan } from "@/lib/scoring";
import { nextStep } from "@/lib/phase";

const ctx = { rules: DEFAULT_RULES, cash: 200, myTeamId: "ME", validTargets: ["R1", "R2"] };

function draft(): PlanDraft {
  const p = rerunPlan("ME");
  p.slots["7PM"] = { genre: "NEWS", marketing: 0 };
  p.slots["10PM"] = { genre: "DOCU", marketing: 0 };
  return { slots: p.slots, attack: null };
}

describe("validatePlan", () => {
  it("accepts a valid 2-show plan", () => expect(validatePlan(draft(), ctx)).toBeNull());
  it("needs 2 real shows", () => {
    const p = draft();
    p.slots["10PM"] = { genre: null, marketing: 0 };
    expect(validatePlan(p, ctx)).toMatch(/at least 2/);
  });
  it("waives the 2-show rule under ₹11 Cr", () => {
    expect(minShowsWaiverThreshold(DEFAULT_RULES)).toBe(11);
    const p = draft();
    p.slots["7PM"] = { genre: null, marketing: 0 };
    expect(validatePlan(p, { ...ctx, cash: 10 })).toBeNull();
  });
  it("rejects marketing over the cap or fractional", () => {
    const p = draft();
    p.slots["7PM"].marketing = 21;
    expect(validatePlan(p, ctx)).toMatch(/whole number/);
    p.slots["7PM"].marketing = 0.5;
    expect(validatePlan(p, ctx)).toMatch(/whole number/);
  });
  it("rejects marketing on a rerun", () => {
    const p = draft();
    p.slots["8PM"] = { genre: null, marketing: 3 };
    expect(validatePlan(p, ctx)).toMatch(/Rerun/);
  });
  it("blocks spending more than your cash", () => {
    const p = draft();
    p.slots["8PM"] = { genre: "SPORTS", marketing: 20 };
    p.slots["9PM"] = { genre: "CRIME", marketing: 20 };
    p.attack = { teamId: "R1", slot: "8PM" };
    expect(planCost(p, DEFAULT_RULES)).toBe(8 + 3 + 50 + 40 + 12);
    expect(validatePlan(p, { ...ctx, cash: 100 })).toMatch(/only have/);
  });
  it("blocks attacking yourself or an unknown team", () => {
    const p = draft();
    p.attack = { teamId: "ME", slot: "7PM" };
    expect(validatePlan(p, ctx)).toMatch(/yourself/);
    p.attack = { teamId: "ZZ", slot: "7PM" };
    expect(validatePlan(p, ctx)).toMatch(/valid team/);
  });
});

describe("nextStep", () => {
  it("walks the state machine", () => {
    expect(nextStep({ phase: "lobby", round_no: null, reveal_slot: 0 }, "open").nextRound).toBe(0);
    expect(nextStep({ phase: "results", round_no: 0, reveal_slot: 3 }, "open").nextRound).toBe(1);
    expect(nextStep({ phase: "results", round_no: 7, reveal_slot: 3 }, "running").action).toBe("halftime");
    expect(nextStep({ phase: "results", round_no: 3, reveal_slot: 3 }, "running").nextRound).toBe(4);
    expect(nextStep({ phase: "halftime", round_no: 7, reveal_slot: 3 }, "running").nextRound).toBe(8);
    expect(nextStep({ phase: "results", round_no: 6, reveal_slot: 3 }, "running").nextRound).toBe(7);
    expect(nextStep({ phase: "results", round_no: 10, reveal_slot: 3 }, "running").action).toBe("finish");
    expect(nextStep({ phase: "revealing", round_no: 2, reveal_slot: 3 }, "running").action).toBe("publish");
  });
});
