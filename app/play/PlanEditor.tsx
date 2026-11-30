"use client";

import { useEffect, useRef, useState } from "react";
import type { MyPlan, savePlan as SavePlanFn, setReady as SetReadyFn } from "@/actions/team";

/** POST to /api/team/<action>. Throws only on network failure (so callers can retry). */
async function post<T>(action: "save" | "ready", body: unknown): Promise<T> {
  const r = await fetch(`/api/team/${action}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  if (r.status >= 500) throw new Error(`Server error (${r.status})`);
  return (await r.json()) as T;
}
const savePlan = (plan: PlanDraft) => post<Awaited<ReturnType<typeof SavePlanFn>>>("save", { plan });
const setReady = (ready: boolean) => post<Awaited<ReturnType<typeof SetReadyFn>>>("ready", { ready });

/** Unsaved edits kept in this browser: `base` is the server version they were made on top of. */
type LocalDraft = { draft: PlanDraft; base: number; dirty: boolean };
function readLocal(key: string): LocalDraft | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw);
    // old format (plain draft, written on every edit): always the latest local edits
    return v && v.draft ? (v as LocalDraft) : { draft: v as PlanDraft, base: Number.MAX_SAFE_INTEGER, dirty: true };
  } catch {
    return null;
  }
}
import { GENRES, GENRE_CODES, SLOT_CODES, SLOT_LABEL, type GenreCode, type SlotCode } from "@/lib/constants";
import { planCost, validatePlan, type PlanDraft } from "@/lib/rules";
import { rerunPlan } from "@/lib/scoring";
import type { PublicView } from "@/lib/view";
import { Button, Channel, Money, cx, fmt } from "@/components/ui";

type Status = { kind: "idle" | "saving" | "saved" | "invalid" | "error"; msg?: string };

function emptyDraft(): PlanDraft {
  return { slots: rerunPlan("").slots, attack: null };
}

export default function PlanEditor({ view, teamId, cash, serverPlan }: { view: PublicView; teamId: string; cash: number; serverPlan: MyPlan | null }) {
  const { rules, ratings } = view;
  // Unsaved edits also live in this browser, so a refresh or a dropped connection never loses them.
  const localKey = `plan-draft-${view.game.id}-${view.state.round_no}`;
  // Prefer this browser's unsaved edits over the server copy, unless a teammate saved something newer since.
  const [restored] = useState<LocalDraft | null>(() => {
    if (typeof window === "undefined") return null;
    const l = readLocal(localKey);
    return l && l.dirty && l.base >= (serverPlan?.version ?? 0) ? l : null;
  });
  const [draft, setDraft] = useState<PlanDraft>(() =>
    restored ? restored.draft : serverPlan ? { slots: serverPlan.slots, attack: serverPlan.attack } : emptyDraft(),
  );
  const [status, setStatus] = useState<Status>(restored ? { kind: "saving" } : serverPlan ? { kind: "saved" } : { kind: "idle" });
  const latest = useRef(draft);
  latest.current = draft;
  const retry = useRef<ReturnType<typeof setTimeout> | null>(null);
  const known = useRef(serverPlan?.version ?? 0);
  const pending = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [ready, setReadyState] = useState(serverPlan?.ready ?? false);
  const [readyBusy, setReadyBusy] = useState(false);
  const [readyErr, setReadyErr] = useState<string | null>(null);

  // a teammate locked in / unlocked: follow the server
  useEffect(() => {
    if (!readyBusy) setReadyState(serverPlan?.ready ?? false);
  }, [serverPlan?.ready, readyBusy]);

  const toggleReady = async (next: boolean) => {
    setReadyBusy(true);
    setReadyErr(null);
    const res = await setReady(next);
    setReadyBusy(false);
    if (res.ok) setReadyState(res.data.ready);
    else setReadyErr(res.error);
  };

  const rivals = view.teams.filter((t) => t.id !== teamId && t.active);
  const ctx = { rules, cash, myTeamId: teamId, validTargets: rivals.map((r) => r.id) };

  // A teammate saved a newer plan: adopt it unless we have unsaved edits
  useEffect(() => {
    if (serverPlan && serverPlan.version > known.current && !pending.current) {
      known.current = serverPlan.version;
      setDraft({ slots: serverPlan.slots, attack: serverPlan.attack });
      setStatus({ kind: "saved" });
    }
  }, [serverPlan]);

  const save = async (p: PlanDraft) => {
      if (timer.current) { clearTimeout(timer.current); timer.current = null; }
      if (retry.current) { clearTimeout(retry.current); retry.current = null; }
      const err = validatePlan(p, ctx);
      if (err) {
        pending.current = false;
        setStatus({ kind: "invalid", msg: err });
        return;
      }
      setStatus({ kind: "saving" });
      let res: Awaited<ReturnType<typeof savePlan>>;
      try {
        res = await savePlan(p);
      } catch (e) {
        // network blip: keep it pending and try again shortly with the newest draft
        setStatus({ kind: "error", msg: `Connection lost. Retrying… ${e instanceof Error ? `(${e.message})` : ""}` });
        retry.current = setTimeout(() => save(latest.current), 2000);
        return;
      }
      if (p !== latest.current) return; // a newer edit is already on its way
      pending.current = false;
      if (res.ok) {
        known.current = res.data.version;
        setStatus({ kind: "saved" });
        try { localStorage.setItem(localKey, JSON.stringify({ draft: p, base: res.data.version, dirty: false } satisfies LocalDraft)); } catch {}
      } else {
        if (/locked in/i.test(res.error)) setReadyState(true);
        setStatus({ kind: "error", msg: res.error });
      }
  };

  // Restored unsaved edits (after a refresh / reload): save them now.
  useEffect(() => {
    if (restored) { pending.current = true; save(latest.current); }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Save right away when the tab is hidden or closed, and in the last seconds before the timer ends.
  useEffect(() => {
    const flush = () => { if (pending.current) save(latest.current); };
    const onHide = () => document.visibilityState === "hidden" && flush();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flush);
    const skew = view.serverNow - Date.now();
    const t = setInterval(() => {
      const ends = view.state.timer_ends_at ? Date.parse(view.state.timer_ends_at) : null;
      if (ends && ends - (Date.now() + skew) < 4000) flush();
    }, 1000);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flush);
      clearInterval(t);
    };
  });

  const update = (fn: (d: PlanDraft) => PlanDraft) => {
    if (ready) return;
    const next = fn(structuredClone(draft));
    setDraft(next);
    latest.current = next;
    try { localStorage.setItem(localKey, JSON.stringify({ draft: next, base: known.current, dirty: true } satisfies LocalDraft)); } catch {}
    pending.current = true;
    setStatus({ kind: "saving" });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => save(next), 600);
  };

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); if (retry.current) clearTimeout(retry.current); }, []);

  const spend = planCost(draft, rules);
  const left = Math.round((cash - spend) * 10) / 10;
  const liveErr = validatePlan(draft, ctx);
  const bad = !ready && (status.kind === "invalid" || status.kind === "error" || (!!liveErr && status.kind !== "saving"));
  const canLock = status.kind === "saved" && !liveErr && !pending.current;
  const hasSaved = known.current > 0;

  return (
    <div className="space-y-3 pb-36">
      {ready ? (
        <div className="panel animate-pop flex items-center gap-3 border-up/50 bg-up/[0.07] p-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-up text-lg font-bold text-ink-950">✓</span>
          <div>
            <div className="font-semibold text-up">Done. OK to lock.</div>
            <div className="text-sm text-ink-300">You told the host you&apos;re finished. Unlock to change anything before time runs out.</div>
          </div>
        </div>
      ) : canLock ? (
        <div className="panel animate-pop flex items-center gap-3 border-amber/50 bg-amber/[0.07] p-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-full border-2 border-amber text-lg font-bold text-amber">✓</span>
          <div>
            <div className="font-semibold text-amber">Plan saved. Ready to lock.</div>
            <div className="text-sm text-ink-300">This plan airs if time runs out. When your team agrees, press &ldquo;We&rsquo;re done&rdquo; below.</div>
          </div>
        </div>
      ) : null}
      <fieldset disabled={ready} className={cx("space-y-3 transition-opacity", ready && "opacity-55")}>
      {SLOT_CODES.map((s, i) => (
        <SlotCard
          key={s}
          slot={s}
          index={i}
          viewers={rules.slot_config[s].viewers}
          cost={rules.slot_config[s].cost}
          cap={rules.marketing_cap}
          pcts={ratings ? ratings[s] : null}
          genre={draft.slots[s].genre}
          marketing={draft.slots[s].marketing}
          onGenre={(g) => update((d) => { d.slots[s] = { genre: g, marketing: g ? d.slots[s].marketing : 0 }; return d; })}
          onMarketing={(m) => update((d) => { d.slots[s].marketing = Math.max(0, Math.min(rules.marketing_cap, Math.round(m))); return d; })}
        />
      ))}

      {/* Attack */}
      <section className="panel overflow-hidden">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-700/70 px-4 py-3">
          <div className="flex items-center gap-2">
            <svg viewBox="0 0 16 16" className="size-4 text-onair"><circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M8 0v4M8 12v4M0 8h4M12 8h4" stroke="currentColor" strokeWidth="1.6" /></svg>
            <h3 className="display text-2xl">Attack ad</h3>
          </div>
          <span className="label">₹{rules.attack_cost} Cr · halves one slot</span>
        </header>
        <div className="space-y-3 p-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={!draft.attack}
              onClick={() => update((d) => { d.attack = null; return d; })}
              className={cx("rounded-md border px-3 py-2 text-sm transition-colors", !draft.attack ? "border-paper bg-paper text-ink-950" : "border-ink-600 bg-ink-800 text-ink-300 hover:border-ink-500")}
            >
              No attack
            </button>
            {rivals.map((r) => (
              <button
                key={r.id}
                type="button"
                aria-pressed={draft.attack?.teamId === r.id}
                onClick={() => update((d) => { d.attack = { teamId: r.id, slot: d.attack?.slot ?? "8PM" }; return d; })}
                className={cx("flex items-center gap-1.5 rounded-md border px-3 py-2 text-sm transition-colors", draft.attack?.teamId === r.id ? "border-onair bg-onair/15 text-paper" : "border-ink-600 bg-ink-800 text-ink-300 hover:border-ink-500")}
              >
                <Channel n={r.channel} />
                {r.name}
              </button>
            ))}
          </div>
          {draft.attack ? (
            <div className="animate-rise">
              <div className="label mb-2">Which slot?</div>
              <div className="grid grid-cols-4 gap-2">
                {SLOT_CODES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={draft.attack?.slot === s}
                    onClick={() => update((d) => { d.attack = { teamId: d.attack!.teamId, slot: s }; return d; })}
                    className={cx("display rounded-md border py-2.5 text-lg transition-colors sm:text-xl", draft.attack?.slot === s ? "border-onair bg-onair text-white" : "border-ink-600 bg-ink-800 text-ink-300")}
                  >
                    {SLOT_LABEL[s]}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-xs text-ink-400">Lost viewers switch off. You don&apos;t gain any. Everyone sees who attacked after the round.</p>
            </div>
          ) : null}
        </div>
      </section>
      </fieldset>

      {/* Sticky spend bar */}
      <div className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className={cx("mx-auto max-w-2xl rounded-lg border px-4 py-3 shadow-2xl backdrop-blur-md transition-colors", ready ? "border-up/60 bg-[#0f2318]/95" : bad ? "border-down/60 bg-[#2a1310]/95" : "border-ink-600 bg-ink-850/95")}>
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs sm:text-sm">
            <span>Spend <b className="font-semibold"><Money value={spend} /></b></span>
            <span>Cash left <b className={cx("font-semibold", left < 0 && "text-down")}><Money value={left} /></b></span>
            <span className={cx("flex items-center gap-1.5 font-semibold", ready || status.kind === "saved" ? "text-up" : bad ? "text-down" : "text-ink-300")}>
              {ready ? "Done ✓" : status.kind === "saving" ? "Autosaving…" : status.kind === "saved" && !liveErr ? "Autosaved ✓" : bad ? (hasSaved ? "Change not saved" : "Not saved") : "Not saved yet"}
            </span>
          </div>
          {bad && (status.msg || liveErr) ? (
            <div className="mt-1 text-xs text-down">
              {status.msg ?? liveErr}
              {hasSaved && status.kind !== "error" ? <span className="text-ink-300"> Your last saved plan still counts.</span> : null}
            </div>
          ) : null}
          {readyErr ? <div className="mt-1 text-xs text-down">{readyErr}</div> : null}
          <div className="mt-2.5">
            {ready ? (
              <Button variant="ghost" className="h-11 w-full border border-ink-600" loading={readyBusy} onClick={() => toggleReady(false)}>
                Not done yet, unlock
              </Button>
            ) : (
              <Button variant="primary" className={cx("h-11 w-full", canLock && "shadow-[0_0_0_3px_rgba(255,190,80,.35)]")} loading={readyBusy} disabled={!canLock} onClick={() => toggleReady(true)}>
                {canLock ? "We’re done, OK to lock" : status.kind === "saving" ? "Saving…" : "Finish a valid plan first"}
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function SlotCard(props: {
  slot: SlotCode; index: number; viewers: number; cost: number; cap: number;
  pcts: Record<GenreCode, number> | null; genre: GenreCode | null; marketing: number;
  onGenre: (g: GenreCode | null) => void; onMarketing: (m: number) => void;
}) {
  const { slot, viewers, cost, cap, pcts, genre, marketing } = props;
  const want = genre && pcts ? (viewers * pcts[genre]) / 100 : 0;
  return (
    <section className="panel animate-rise overflow-hidden" style={{ animationDelay: `${props.index * 60}ms` }}>
      <div className="h-1 transition-colors" style={{ background: genre ? GENRES[genre].color : "var(--color-ink-700)" }} />
      <header className="flex flex-wrap items-baseline justify-between gap-x-3 px-4 pb-2 pt-3">
        <h3 className="display text-4xl">{SLOT_LABEL[slot]}</h3>
        <span className="label">{viewers} viewers · show ₹{cost} Cr</span>
      </header>
      <div className="grid grid-cols-2 gap-1.5 px-3 sm:grid-cols-3">
        {GENRE_CODES.map((g) => {
          const on = genre === g;
          const pct = pcts?.[g] ?? 0;
          return (
            <button
              key={g}
              type="button"
              aria-pressed={on}
              onClick={() => props.onGenre(g)}
              className={cx(
                "relative flex min-h-[52px] flex-col items-start justify-center overflow-hidden rounded-md border px-2.5 py-1.5 text-left transition-all active:scale-[0.98]",
                on ? "border-transparent text-ink-950" : "border-ink-700 bg-ink-800/70 hover:border-ink-500",
              )}
              style={on ? { background: GENRES[g].color } : undefined}
            >
              {!on ? <span className="absolute inset-y-0 left-0 w-1" style={{ background: GENRES[g].color }} /> : null}
              <span className="text-sm font-semibold leading-tight">{GENRES[g].name}</span>
              {pcts ? (
                <span className={cx("num text-[11px]", on ? "text-ink-950/75" : "text-ink-400")}>
                  {pct}% · {fmt((viewers * pct) / 100)} want
                </span>
              ) : null}
            </button>
          );
        })}
        <button
          type="button"
          aria-pressed={genre === null}
          onClick={() => props.onGenre(null)}
          className={cx(
            "col-span-2 flex min-h-[44px] items-center justify-between rounded-md border border-dashed px-2.5 text-sm transition-colors sm:col-span-3",
            genre === null ? "border-paper bg-ink-700 text-paper" : "border-ink-600 text-ink-400 hover:border-ink-500",
          )}
        >
          <span className="font-semibold">Rerun</span>
          <span className="num text-[11px]">free · earns ₹0</span>
        </button>
      </div>

      {genre ? (
        <div className="mt-3 border-t border-ink-700/70 px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <span className="label">Marketing</span>
            <div className="flex items-center gap-1">
              <button type="button" aria-label="Less marketing" onClick={() => props.onMarketing(marketing - 1)} className="key min-h-10 w-10 px-0 text-lg" disabled={marketing <= 0}>−</button>
              <span className="num w-16 text-center text-xl font-semibold">₹{marketing}</span>
              <button type="button" aria-label="More marketing" onClick={() => props.onMarketing(marketing + 1)} className="key min-h-10 w-10 px-0 text-lg" disabled={marketing >= cap}>+</button>
            </div>
          </div>
          <input
            type="range"
            min={0}
            max={cap}
            step={1}
            value={marketing}
            onChange={(e) => props.onMarketing(Number(e.target.value))}
            className="mt-2 w-full"
            aria-label="Marketing spend"
          />
          <div className="mt-1 flex flex-wrap justify-between gap-x-2 gap-y-0.5 text-xs text-ink-400">
            {pcts ? (
              <span>
                If alone: <Money value={want - cost} sign />{marketing ? <span> (marketing wasted)</span> : null}
              </span>
            ) : (
              <span>Alone on a genre? Marketing is wasted.</span>
            )}
            <span>Break-even {cost + marketing} viewers</span>
          </div>
        </div>
      ) : (
        <div className="h-3" />
      )}
    </section>
  );
}
