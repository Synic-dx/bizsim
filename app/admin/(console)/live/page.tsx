"use client";

import { SyncButton } from "@/components/SyncButton";
import { confirmBox, promptBox } from "@/components/dialogs";
import { useEffect, useRef, useState } from "react";
import {
  adminEditPlan, advancePhase, botsPlay, createBotTeams, extendTimer, forceState, getLiveControl, lockNow,
  pauseTimer, reopenDeciding, rescoreRound, setGameStatus, setTimer,
} from "@/actions/admin";
import { askReason, Modal, NeedGame, PageHead, StatusPill, useAdmin } from "@/components/admin/kit";
import { Leaderboard, RatingsGrid, RevealSlotBoard } from "@/components/game";
import { WhatsGoingOn } from "@/components/news";
import { Button, Channel, Clock, Field, GenreTag, Led, Money, OnAir, Panel, cx, useCountdown } from "@/components/ui";
import { feed, useLive } from "@/components/useLive";
import { GENRES, GENRE_CODES, PHASE_LABEL, ROUND_NOS, SLOT_CODES, SLOT_LABEL, TOTAL_ROUNDS, roundName, type GenreCode, type Phase, type SlotCode } from "@/lib/constants";
import { nextStep } from "@/lib/phase";
import type { PlanDraft } from "@/lib/rules";
import { rerunPlan } from "@/lib/scoring";

type Live = NonNullable<Awaited<ReturnType<typeof getLiveControl>> extends infer R ? (R extends { ok: true; data: infer D } ? D : never) : never>;

export default function LivePage() {
  const { game, run, reload } = useAdmin();
  const [showPicks, setShowPicks] = useState(false);
  const [editing, setEditing] = useState<{ teamId: string; name: string } | null>(null);
  const [forcing, setForcing] = useState(false);
  const [busy, setBusy] = useState(false);
  const { data, refresh, syncing, lastSync, realtime, error: liveErr } = useLive(
    async () => {
      if (!game) return null;
      const r = await feed<Awaited<ReturnType<typeof getLiveControl>>>("control", { game: game.id });
      return { r, at: Date.now() };
    },
    { gameId: game?.id, fast: true, fastMs: 2000 },
  );
  const live = data?.r.ok ? data.r.data : null;
  const offset = live ? live.view.serverNow - data!.at : 0;
  const { left, paused } = useCountdown(live?.view.state.timer_ends_at ?? null, live?.view.state.timer_paused_left ?? null, offset);

  // Auto-lock when the countdown hits zero (the server also refuses late saves)
  const autoLocked = useRef<string | null>(null);
  useEffect(() => {
    if (!live || !game) return;
    const key = `${live.view.state.round_no}`;
    if (live.view.state.phase === "deciding" && left === 0 && !paused && autoLocked.current !== key) {
      autoLocked.current = key;
      run(lockNow(game.id), "Time's up: plans locked").then(refresh);
    }
  }, [left, paused, live, game, run, refresh]);

  if (!game) return <NeedGame />;
  if (data && !data.r.ok) return <PageHead title="Live control" sub={data.r.error} />;
  if (!live) return <PageHead title="Live control" sub="Loading…" />;

  const st = live.view.state;
  const step = nextStep({ phase: st.phase, round_no: st.round_no, reveal_slot: st.reveal_slot }, live.game.status);
  const savedCount = live.view.teams.filter((t) => t.saved).length;
  const activeCount = live.view.teams.filter((t) => t.active).length;
  const readyCount = live.view.teams.filter((t) => t.ready && t.active).length;
  const allReady = st.phase === "deciding" && activeCount > 0 && readyCount === activeCount;

  async function doStep() {
    setBusy(true);
    if (live!.game.status === "draft") await run(setGameStatus(game!.id, "open"), "Game opened for joining");
    else await run(advancePhase(game!.id, { phase: st.phase, reveal_slot: st.reveal_slot }), step.label);
    setBusy(false);
    refresh();
    reload();
  }

  return (
    <div>
      <PageHead
        title="Live control"
        sub={<span className="flex items-center gap-2">{live.game.name} <StatusPill status={live.game.status} /></span>}
        right={
          <>
            <a className="key" target="_blank" href={`/screen/${live.game.code}?key=${live.game.screen_key}`}>Open big screen ↗</a>
            <Button onClick={() => setForcing(true)}>Force state…</Button>
            <SyncButton syncing={syncing} lastSync={lastSync} realtime={realtime} error={liveErr} onRefresh={refresh} />
          </>
        }
      />

      {/* The big button */}
      <div className="grid gap-4 xl:grid-cols-[1.3fr_1fr]">
        <Panel className="overflow-hidden" rack>
          <div className="flex flex-wrap items-center justify-between gap-6 p-4 sm:p-6">
            <div>
              <div className="flex flex-wrap items-center gap-3">
                <OnAir live={st.phase === "deciding" && !paused} label={PHASE_LABEL[st.phase]} />
                <span className="label">{st.round_no === null ? "Before practice" : st.round_no < 1 ? `${roundName(st.round_no)} · not counted` : `Round ${st.round_no} of ${TOTAL_ROUNDS}`}</span>
                {st.phase === "revealing" ? <span className="label">Showing {SLOT_LABEL[SLOT_CODES[st.reveal_slot]]}</span> : null}
              </div>
              {live.view.round?.events.length ? (
                <ol className="mt-3 space-y-1">
                  {live.view.round.events.map((e, i) => (
                    <li key={i} className="flex gap-2 text-lg font-semibold leading-snug sm:text-xl">
                      <span className="display text-amber">{i + 1}</span>
                      {e}
                    </li>
                  ))}
                </ol>
              ) : (
                <div className="display mt-3 text-4xl sm:text-5xl">{st.phase === "lobby" ? "Lobby" : "—"}</div>
              )}
              {st.phase === "deciding" ? (
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
                  <Clock left={left} paused={paused} />
                  <span className="label">{savedCount}/{live.teams.length} saved</span>
                  <span className={cx("label", allReady ? "text-up" : "text-amber")}>{readyCount}/{activeCount} locked in</span>
                </div>
              ) : null}
            </div>
            <div className="flex w-full flex-col items-stretch gap-2 sm:w-auto">
              <Button variant={st.phase === "deciding" ? "red" : "primary"} className="h-16 w-full text-lg sm:min-w-64" loading={busy} disabled={step.action === "none" && live.game.status !== "draft"} onClick={doStep}>
                {live.game.status === "draft" ? "Open for joining" : step.label} →
              </Button>
              {st.phase === "lobby" && st.round_no === null && live.game.status === "open" ? (
                <Button
                  variant="ghost"
                  onClick={async () => {
                    if (!await confirmBox("Skip practice and start Round 1 now?")) return;
                    await run(forceState(game.id, { phase: "lobby", round_no: 0, reveal_slot: 0 }, "Skip practice"));
                    await run(advancePhase(game.id), "Round 1 started");
                    refresh();
                    reload();
                  }}
                >
                  Skip practice, start Round 1
                </Button>
              ) : null}
            </div>
          </div>
          {allReady ? (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-up/40 bg-up/[0.08] px-4 py-3 sm:px-6">
              <span className="text-sm font-semibold text-up">All {activeCount} teams have locked in.</span>
              <Button variant="red" className="min-h-9" disabled={busy} onClick={async () => { if (await confirmBox({ title: "Everyone is locked in.", body: "Stop the timer and reveal 7 PM now?", ok: "Lock & reveal" })) await doStep(); }}>Lock &amp; reveal now</Button>
            </div>
          ) : null}
          {st.phase === "deciding" ? (
            <div className="flex flex-wrap gap-2 border-t border-ink-700/70 px-6 py-3">
              <Button disabled={st.timer_extended} onClick={async () => { await run(extendTimer(game.id, 60), "+1 minute"); refresh(); }}>+1 min {st.timer_extended ? "(used)" : ""}</Button>
              <Button onClick={async () => { await run(pauseTimer(game.id), paused ? "Timer resumed" : "Timer paused"); refresh(); }}>{paused ? "Resume timer" : "Pause timer"}</Button>
              <Button
                onClick={async () => {
                  const s = await promptBox("Set the timer to how many seconds from now?", "120");
                  if (!s) return;
                  const r = await askReason("Set timer");
                  if (!r) return;
                  await run(setTimer(game.id, Number(s), r), "Timer set");
                  refresh();
                }}
              >
                Set timer…
              </Button>
              <Button variant="red" onClick={async () => { if (await confirmBox({ title: "Lock all plans now?", body: "Teams can no longer change their plans.", ok: "Lock now", tone: "danger" })) { await run(lockNow(game.id), "Locked"); refresh(); } }}>Lock now</Button>
            </div>
          ) : null}
        </Panel>

        <Panel label="Emergency & testing" pad>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              disabled={!live.round}
              onClick={async () => {
                const s = await promptBox("Re-open deciding for how many seconds?", "120");
                if (!s) return;
                const r = await askReason("Re-open deciding (deletes this round's scoring)");
                if (!r) return;
                await run(reopenDeciding(game.id, Number(s), r), "Deciding re-opened");
                refresh();
              }}
            >
              Re-open deciding
            </Button>
            <Button
              disabled={st.round_no === null}
              onClick={async () => {
                const n = await promptBox("Re-run scoring for which round?", String(st.round_no ?? 1));
                if (n === null) return;
                const r = await askReason(`Re-run scoring for round ${n}`);
                if (!r) return;
                await run(rescoreRound(game.id, Number(n), r), "Round re-scored");
                refresh();
              }}
            >
              Re-run scoring
            </Button>
            <Button onClick={async () => { const n = await promptBox("How many bot teams?", "6"); if (n) { await run(createBotTeams(game.id, Number(n)), "Bots added"); refresh(); } }}>Add bot teams</Button>
            <Button disabled={st.phase !== "deciding"} onClick={async () => { const n = await run(botsPlay(game.id)); if (n !== undefined) { refresh(); } }}>Bots save plans</Button>
          </div>
          <p className="mt-3 text-xs text-ink-400">Every action here is logged. Bot teams are for dry runs; delete them on the Teams page.</p>
        </Panel>
      </div>

      {/* Teams */}
      <Panel
        className="mt-4"
        label={`Teams · ${live.teams.length}`}
        right={
          <label className="flex cursor-pointer items-center gap-2 text-xs text-ink-300">
            <input type="checkbox" checked={showPicks} onChange={(e) => setShowPicks(e.target.checked)} />
            Show picks (keep off when projecting)
          </label>
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead>
              <tr className="label border-b border-ink-700/70">
                <th className="px-4 py-2 text-left font-medium">Team</th>
                <th className="px-2 py-2 text-left font-medium">Status</th>
                <th className="px-2 py-2 text-right font-medium">Spendable</th>
                <th className="px-2 py-2 text-right font-medium">Board</th>
                {showPicks ? SLOT_CODES.map((s) => <th key={s} className="px-2 py-2 text-left font-medium">{SLOT_LABEL[s]}</th>) : null}
                {showPicks ? <th className="px-2 py-2 text-left font-medium">Attack</th> : null}
                <th className="px-4 py-2 text-right font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {live.teams.map((t) => {
                const vt = live.view.teams.find((x) => x.id === t.id);
                return (
                  <tr key={t.id} className={cx("border-b border-ink-700/50", !t.is_active && "opacity-50")}>
                    <td className="px-4 py-2.5">
                      <span className="flex items-center gap-2"><Channel n={t.channel} />{t.name}</span>
                    </td>
                    <td className="px-2 py-2.5">
                      <span className="flex items-center gap-3 text-xs">
                        <span className="flex items-center gap-1"><Led on={!!vt?.online} />{vt?.online ? "online" : "offline"}</span>
                        {st.phase === "deciding" || t.plan ? (
                          <>
                            <span className="flex items-center gap-1"><Led on color={t.plan ? "up" : "red"} />{t.plan ? `saved v${t.plan.version}` : "not saved"}</span>
                            {t.plan?.ready ? <span className="rounded border border-up/50 bg-up/10 px-1.5 py-0.5 font-semibold text-up">LOCKED IN</span> : null}
                          </>
                        ) : null}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-right"><Money value={t.cash} /></td>
                    <td className="px-2 py-2.5 text-right text-ink-400"><Money value={t.boardCash} /></td>
                    {showPicks
                      ? SLOT_CODES.map((s) => (
                          <td key={s} className="px-2 py-2.5 text-xs">
                            {t.plan ? <><GenreTag genre={t.plan.slots[s].genre} /> <span className="num text-ink-400">₹{t.plan.slots[s].marketing}</span></> : <span className="text-ink-600">—</span>}
                          </td>
                        ))
                      : null}
                    {showPicks ? (
                      <td className="px-2 py-2.5 text-xs text-onair">
                        {t.plan?.attack ? `${live.teams.find((x) => x.id === t.plan!.attack!.teamId)?.name ?? "?"} @ ${SLOT_LABEL[t.plan.attack.slot]}` : ""}
                      </td>
                    ) : null}
                    <td className="px-4 py-2.5 text-right">
                      <Button variant="ghost" className="min-h-8 px-2 text-xs" disabled={st.round_no === null} onClick={() => setEditing({ teamId: t.id, name: t.name })}>Edit plan</Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>

      {/* What the screens show */}
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Panel label="On the big screen">
          <div className="p-4">
            {live.view.ratings && (st.phase === "ratings" || st.phase === "deciding" || st.phase === "locked") ? (
              <div className="space-y-4">
                <WhatsGoingOn events={live.view.round?.events ?? []} compact />
                <div>
                  <div className="label mb-2 text-onair">Hidden genre shares · admin only, teams see these at the reveal</div>
                  <RatingsGrid ratings={live.view.ratings} rules={live.view.rules} spike={live.round?.spike_genre ?? null} />
                </div>
              </div>
            ) : live.view.reveal ? (
              <RevealSlotBoard slot={live.view.reveal[Math.min(st.reveal_slot, live.view.reveal.length - 1)]} />
            ) : (
              <p className="text-sm text-ink-400">Lobby / standings.</p>
            )}
          </div>
        </Panel>
        <Panel label="Leaderboard (published rounds)">
          <div className="p-2">{live.view.standings ? <Leaderboard rows={live.view.standings} /> : null}</div>
        </Panel>
      </div>

      {editing ? (
        <PlanEditModal
          live={live}
          teamId={editing.teamId}
          name={editing.name}
          onClose={() => setEditing(null)}
          onSave={async (round, plan, reason, skip) => {
            const ok = await run(adminEditPlan(game.id, editing.teamId, round, plan, reason, skip), "Plan saved");
            if (ok !== undefined) { setEditing(null); refresh(); }
          }}
        />
      ) : null}
      {forcing ? (
        <ForceModal
          live={live}
          onClose={() => setForcing(false)}
          onSave={async (patch, reason) => {
            const ok = await run(forceState(game.id, patch, reason), "State forced");
            if (ok !== undefined) { setForcing(false); refresh(); reload(); }
          }}
        />
      ) : null}
    </div>
  );
}

function PlanEditModal({ live, teamId, name, onClose, onSave }: { live: Live; teamId: string; name: string; onClose: () => void; onSave: (round: number, plan: PlanDraft, reason: string, skip: boolean) => void }) {
  const current = live.teams.find((t) => t.id === teamId)?.plan;
  const [round, setRound] = useState(live.view.state.round_no ?? 1);
  const [plan, setPlan] = useState<PlanDraft>(current ? { slots: structuredClone(current.slots), attack: current.attack } : { slots: rerunPlan(teamId).slots, attack: null });
  const [reason, setReason] = useState("");
  const [skip, setSkip] = useState(false);
  const set = (s: SlotCode, patch: Partial<{ genre: GenreCode | null; marketing: number }>) =>
    setPlan((p) => ({ ...p, slots: { ...p.slots, [s]: { ...p.slots[s], ...patch, ...(patch.genre === null ? { marketing: 0 } : {}) } } }));
  return (
    <Modal open onClose={onClose} title={`Edit plan · ${name}`} wide>
      <div className="grid gap-3 sm:grid-cols-[8rem_1fr]">
        <Field label="Round">
          <select className="field" value={round} onChange={(e) => setRound(Number(e.target.value))}>
            {ROUND_NOS.map((n) => <option key={n} value={n}>{roundName(n)}</option>)}
          </select>
        </Field>
        <p className="self-end pb-3 text-xs text-ink-400">
          {round === live.view.state.round_no ? "Editing the current round." : "Editing another round: re-run scoring for it afterwards."} Saving ignores the timer.
        </p>
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {SLOT_CODES.map((s) => (
          <div key={s} className="flex items-center gap-2 rounded-md border border-ink-700 bg-ink-850 p-2">
            <span className="display w-14 text-xl">{SLOT_LABEL[s]}</span>
            <select className="field min-h-10 flex-1 text-sm" value={plan.slots[s].genre ?? ""} onChange={(e) => set(s, { genre: (e.target.value || null) as GenreCode | null })}>
              <option value="">Rerun</option>
              {GENRE_CODES.map((g) => <option key={g} value={g}>{GENRES[g].name}</option>)}
            </select>
            <input className="field min-h-10 w-20 text-sm" type="number" min={0} value={plan.slots[s].marketing} disabled={!plan.slots[s].genre} onChange={(e) => set(s, { marketing: Math.max(0, Math.round(Number(e.target.value))) })} />
          </div>
        ))}
      </div>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Field label="Attack target">
          <select className="field" value={plan.attack?.teamId ?? ""} onChange={(e) => setPlan((p) => ({ ...p, attack: e.target.value ? { teamId: e.target.value, slot: p.attack?.slot ?? "8PM" } : null }))}>
            <option value="">No attack</option>
            {live.teams.filter((t) => t.id !== teamId).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        </Field>
        <Field label="Attack slot">
          <select className="field" disabled={!plan.attack} value={plan.attack?.slot ?? "8PM"} onChange={(e) => setPlan((p) => ({ ...p, attack: p.attack ? { ...p.attack, slot: e.target.value as SlotCode } : null }))}>
            {SLOT_CODES.map((s) => <option key={s} value={s}>{SLOT_LABEL[s]}</option>)}
          </select>
        </Field>
      </div>
      <div className="mt-3 space-y-3">
        <label className="flex items-center gap-2 text-sm text-ink-300">
          <input type="checkbox" checked={skip} onChange={(e) => setSkip(e.target.checked)} /> Skip rule checks (min shows, marketing cap, cash)
        </label>
        <Field label="Reason (logged)">
          <input className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Team's phone died, they told us their picks" />
        </Field>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={reason.trim().length < 3} onClick={() => onSave(round, plan, reason, skip)}>Save plan</Button>
        </div>
      </div>
    </Modal>
  );
}

function ForceModal({ live, onClose, onSave }: { live: Live; onClose: () => void; onSave: (p: { phase: Phase; round_no: number | null; reveal_slot: number; timerSeconds?: number }, reason: string) => void }) {
  const st = live.view.state;
  const [phase, setPhase] = useState<Phase>(st.phase);
  const [round, setRound] = useState<string>(st.round_no === null ? "" : String(st.round_no));
  const [slot, setSlot] = useState(st.reveal_slot);
  const [secs, setSecs] = useState(120);
  const [reason, setReason] = useState("");
  return (
    <Modal open onClose={onClose} title="Force state">
      <p className="mb-4 text-sm text-ink-400">Puts the game into any phase, round and reveal slot. Scoring is not re-run. Use Re-run scoring if needed.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Phase">
          <select className="field" value={phase} onChange={(e) => setPhase(e.target.value as Phase)}>
            {(Object.keys(PHASE_LABEL) as Phase[]).map((p) => <option key={p} value={p}>{PHASE_LABEL[p]}</option>)}
          </select>
        </Field>
        <Field label="Round">
          <select className="field" value={round} onChange={(e) => setRound(e.target.value)}>
            <option value="">None</option>
            {ROUND_NOS.map((n) => <option key={n} value={n}>{roundName(n)}</option>)}
          </select>
        </Field>
        <Field label="Reveal slot">
          <select className="field" value={slot} onChange={(e) => setSlot(Number(e.target.value))}>
            {SLOT_CODES.map((s, i) => <option key={s} value={i}>{SLOT_LABEL[s]}</option>)}
          </select>
        </Field>
        <Field label="Timer (if deciding)">
          <input className="field" type="number" value={secs} onChange={(e) => setSecs(Number(e.target.value))} />
        </Field>
      </div>
      <div className="mt-3">
        <Field label="Reason (logged)">
          <input className="field" value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="red" disabled={reason.trim().length < 3} onClick={() => onSave({ phase, round_no: round === "" ? null : Number(round), reveal_slot: slot, timerSeconds: secs }, reason)}>Force it</Button>
      </div>
    </Modal>
  );
}
