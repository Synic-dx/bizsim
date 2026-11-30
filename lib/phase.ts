import { FIRST_ROUND, HALFTIME_AFTER, TOTAL_ROUNDS, roundName, type Phase } from "./constants";

export interface StateLike {
  phase: Phase;
  round_no: number | null;
  reveal_slot: number;
}

export interface NextStep {
  label: string;
  /** what advancePhase will do */
  action:
    | "start_round"
    | "start_timer"
    | "lock"
    | "lock_reveal"
    | "reveal"
    | "next_slot"
    | "publish"
    | "halftime"
    | "finish"
    | "none";
  nextRound?: number;
}

/** The single next valid step from any state (PRD §13). */
export function nextStep(s: StateLike, status: string): NextStep {
  const r = s.round_no;
  switch (s.phase) {
    case "lobby":
      if (status === "draft") return { label: "Open for joining", action: "none" };
      return r === null || r === undefined
        ? { label: `Start ${roundName(FIRST_ROUND).toLowerCase()}`, action: "start_round", nextRound: FIRST_ROUND }
        : { label: `Start ${roundName(r + 1).toLowerCase()}`, action: "start_round", nextRound: r + 1 };
    case "ratings":
      return { label: "Start timer", action: "start_timer" };
    case "deciding":
      return { label: "Lock & reveal 7 PM", action: "lock_reveal" };
    case "locked":
      return { label: "Reveal 7 PM", action: "reveal" };
    case "revealing":
      return s.reveal_slot < 3
        ? { label: `Next slot (${["7 PM", "8 PM", "9 PM", "10 PM"][s.reveal_slot + 1]})`, action: "next_slot" }
        : { label: "Publish results", action: "publish" };
    case "results":
      if (r !== null && r !== undefined && r < 1) return { label: `Start ${roundName(r + 1).toLowerCase()}`, action: "start_round", nextRound: r + 1 };
      if (r === HALFTIME_AFTER) return { label: "Half-time", action: "halftime" };
      if (r === TOTAL_ROUNDS) return { label: "Finish game", action: "finish" };
      return { label: `Start round ${(r ?? 0) + 1}`, action: "start_round", nextRound: (r ?? 0) + 1 };
    case "halftime":
      return { label: `Start round ${HALFTIME_AFTER + 1}`, action: "start_round", nextRound: HALFTIME_AFTER + 1 };
    case "finished":
      return { label: "Game over", action: "none" };
  }
}
