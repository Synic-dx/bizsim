"use client";

import { SyncButton } from "@/components/SyncButton";
import { useEffect, useState } from "react";
import { getScreenState } from "@/actions/screen";
import { HALFTIME_AFTER, PHASE_LABEL, PLAY_ROUNDS, PRACTICE_ROUNDS, SLOT_CODES, SLOT_LABEL, TOTAL_ROUNDS, isPractice, practiceNo } from "@/lib/constants";
import type { PublicView } from "@/lib/view";
import { AttackLog, Leaderboard, Podium, RevealSlotBoard, SharesTable } from "@/components/game";
import { Favourites, NewsIntro, WhatsGoingOn } from "@/components/news";
import { Channel, Clock, ColorBars, Led, Money, OnAir, StaticBurst, cx, useCountdown } from "@/components/ui";
import { feed, useLive } from "@/components/useLive";

export default function ScreenClient({ code, screenKey }: { code: string; screenKey: string }) {
  const [gameId, setGameId] = useState<string | null>(null);
  const [deciding, setDeciding] = useState(false);
  const { data, refresh, syncing, lastSync, realtime, error: liveErr } = useLive(
    async () => ({ r: await feed<Awaited<ReturnType<typeof getScreenState>>>("screen", { code, key: screenKey }), at: Date.now() }),
    { gameId, fast: deciding, fastMs: 1500, slowMs: 4000 },
  );
  const view = data?.r.ok ? data.r.data : null;
  useEffect(() => setGameId(view?.game.id ?? null), [view?.game.id]);
  useEffect(() => setDeciding(view?.state.phase === "deciding"), [view?.state.phase]);
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.host), []);

  if (!data) return <Standby text="Connecting…" />;
  if (!data.r.ok) return <Standby text={data.r.error} />;
  if (!view) return null;
  const offset = view.serverNow - data.at;
  const phase = view.state.phase;
  const rn = view.state.round_no;

  return (
    <div className="flex min-h-dvh flex-col overflow-hidden px-[3vw] py-[2.5vh]">
      <StaticBurst k={`${phase}-${rn}-${view.state.reveal_slot}`} />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-4">
          <span className="size-4 rounded-full bg-onair shadow-[0_0_14px] shadow-onair" />
          <span className="display truncate text-3xl lg:text-4xl">Business <span className="text-amber">Simulation</span> Game</span>
          <span className="label hidden truncate text-base sm:inline">{view.game.name}</span>
        </div>
        <div className="flex items-center gap-4">
          {rn !== null ? (
            isPractice(rn) ? (
              <span className="label rounded bg-amber px-2.5 py-1 text-base text-ink-950">Practice {practiceNo(rn)} of {PRACTICE_ROUNDS} · doesn&apos;t count</span>
            ) : (
              <span className="label text-base">Round {rn} of {TOTAL_ROUNDS}</span>
            )
          ) : null}
          <OnAir live={phase === "deciding"} label={PHASE_LABEL[phase]} className="text-sm" />
          <SyncButton syncing={syncing} lastSync={lastSync} realtime={realtime} error={liveErr} onRefresh={refresh} className="opacity-60 hover:opacity-100" />
        </div>
      </header>

      <main className="mt-[3vh] flex flex-1 flex-col">
        {phase === "lobby" ? <Lobby view={view} host={origin} /> : null}

        {phase === "ratings" ? (
          <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-6">
            <NewsIntro events={view.round?.events ?? []} roundNo={rn} storageKey={`screen-news-${view.game.id}-${rn}`} targetId="screen-news" size="xl" />
            <WhatsGoingOn id="screen-news" events={view.round?.events ?? []} roundNo={rn} size="xl" />
            <Favourites size="xl" />
          </div>
        ) : null}

        {phase === "deciding" ? <Deciding view={view} offset={offset} /> : null}

        {phase === "locked" ? (
          <div className="grid flex-1 place-items-center">
            <div className="text-center">
              <ColorBars className="mx-auto h-[22vh] w-[min(40vh,80vw)] rounded" animated />
              <div className="display mt-8 text-[clamp(3rem,9vw,10rem)]">All plans locked</div>
              <div className="label mt-2 text-xl">Reveal coming up</div>
            </div>
          </div>
        ) : null}

        {phase === "revealing" && view.reveal ? (
          <div className="flex flex-1 flex-col">
            {view.ratings ? <div className="mb-4"><SharesTable ratings={view.ratings} size="xl" current={view.state.reveal_slot} /></div> : null}
            <div className="mb-4 flex flex-wrap gap-2">
              {SLOT_CODES.map((s, i) => (
                <span key={s} className={cx("display rounded px-3 py-1 text-xl lg:px-4 lg:text-2xl", i === view.state.reveal_slot ? "bg-paper text-ink-950" : i < view.state.reveal_slot ? "bg-ink-700 text-ink-300" : "border border-ink-700 text-ink-600")}>
                  {SLOT_LABEL[s]}
                </span>
              ))}
            </div>
            <RevealSlotBoard key={view.state.reveal_slot} slot={view.reveal[view.state.reveal_slot]} size="xl" />
          </div>
        ) : null}

        {phase === "results" && isPractice(rn) ? (
          <div className="flex flex-1 flex-col gap-6">
            {view.ratings ? <SharesTable ratings={view.ratings} size="xl" /> : null}
            <div className="grid flex-1 place-items-center text-center">
              <div>
                <div className="label text-xl text-amber">Practice {practiceNo(rn!)} of {PRACTICE_ROUNDS} · done</div>
                <div className="display mt-2 text-[clamp(2.5rem,6vw,6rem)]">Just for practice</div>
                <p className="mx-auto mt-3 max-w-2xl text-xl text-ink-300">Nothing from practice counts. The leaderboard starts at Round 1, and everyone starts with the same cash.</p>
              </div>
            </div>
          </div>
        ) : null}

        {phase === "results" && !isPractice(rn) && view.standings ? (
          <div className="flex flex-1 flex-col gap-6">
          {view.ratings ? <SharesTable ratings={view.ratings} size="xl" /> : null}
          <div className="grid flex-1 gap-8 lg:grid-cols-[1.7fr_1fr]">
            <div>
              <div className="display mb-4 text-4xl lg:text-6xl">After round {rn}</div>
              <Leaderboard rows={view.standings} size="xl" limit={12} />
            </div>
            <div>
              <div className="label mb-3 text-lg">This round&apos;s attacks</div>
              <AttackLog attacks={(view.attacks ?? []).filter((a) => a.round === rn)} size="xl" />
            </div>
          </div>
          </div>
        ) : null}

        {phase === "halftime" && view.standings ? (
          <div className="space-y-6">
            <div className="display text-6xl lg:text-8xl">Half-time</div>
            <div className="overflow-x-auto">
            <table className="w-full min-w-[40rem] text-lg lg:text-2xl">
              <thead>
                <tr className="label text-base">
                  <th className="py-2 text-left font-medium">#</th>
                  <th className="py-2 text-left font-medium">Channel</th>
                  {PLAY_ROUNDS.slice(0, HALFTIME_AFTER).map((r) => <th key={r} className="py-2 text-right font-medium">R{r}</th>)}
                  <th className="py-2 text-right font-medium">Cash</th>
                </tr>
              </thead>
              <tbody>
                {view.standings.map((s, i) => (
                  <tr key={s.teamId} className="animate-rise border-t border-ink-700" style={{ animationDelay: `${i * 60}ms` }}>
                    <td className="display py-3 text-4xl text-ink-300">{s.rank}</td>
                    <td className="py-3"><span className="flex items-center gap-3"><Channel n={s.channel} className="text-sm leading-6" />{s.name}</span></td>
                    {PLAY_ROUNDS.slice(0, HALFTIME_AFTER).map((r) => <td key={r} className="py-3 text-right"><Money value={s.perRound[r] ?? 0} sign /></td>)}
                    <td className="py-3 text-right font-semibold"><Money value={s.cash} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            </div>
          </div>
        ) : null}

        {phase === "finished" && view.standings ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-10">
            <div className="display text-center text-5xl text-amber lg:text-7xl">Final Round · Results</div>
            <Podium rows={view.standings} />
            <div className="w-full max-w-5xl">
              <Leaderboard rows={view.standings.slice(3)} size="md" />
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
}

function Standby({ text }: { text: string }) {
  return (
    <div className="relative grid min-h-dvh place-items-center">
      <ColorBars className="absolute inset-0 h-full w-full opacity-90" />
      <div className="relative mx-4 rounded bg-ink-950/90 px-6 py-5 text-center sm:px-10 sm:py-6">
        <div className="display text-4xl sm:text-6xl">Please stand by</div>
        <div className="label mt-2 text-base">{text}</div>
      </div>
    </div>
  );
}

function Lobby({ view, host }: { view: PublicView; host: string }) {
  return (
    <div className="grid flex-1 items-center gap-[4vw] lg:grid-cols-[1.25fr_1fr]">
      <div className="flex flex-col justify-center">
        <div className="label text-xl">Go to</div>
        <div className="display mt-1 break-all text-[clamp(2rem,5vw,6rem)] text-paper">{host || "…"}</div>
        <div className="label mt-8 text-xl">Log in, then enter the code</div>
        <div className="mt-3 flex gap-[1.2vw]">
          {view.game.code.split("").map((c, i) => (
            <span key={i} className="display grid h-[min(17vh,20vw)] w-[min(11vh,13vw)] animate-pop place-items-center rounded-lg border-2 border-ink-600 bg-ink-850 text-[min(12vh,14vw)] text-amber shadow-[inset_0_4px_20px_rgba(0,0,0,.6)]" style={{ animationDelay: `${i * 80}ms` }}>
              {c}
            </span>
          ))}
        </div>
        <ColorBars className="mt-10 h-4 w-full max-w-[70vh] rounded-sm" />
      </div>
      <div className="flex max-h-[70vh] flex-col overflow-hidden">
        <div className="label mb-3 text-lg">{view.teams.length} channels tuned in</div>
        <ul className="grid gap-2 sm:grid-cols-2">
          {view.teams.map((t) => (
            <li key={t.id} className="flex min-w-0 animate-pop items-center gap-3 rounded-md border border-ink-700 bg-ink-850 px-4 py-3 text-lg lg:text-2xl">
              <Channel n={t.channel} className="text-sm leading-6" />
              <span className="truncate">{t.name}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Deciding({ view, offset }: { view: PublicView; offset: number }) {
  const { left, paused } = useCountdown(view.state.timer_ends_at, view.state.timer_paused_left, offset);
  const saved = view.teams.filter((t) => t.saved).length;
  return (
    <div className="grid flex-1 items-center gap-[4vw] lg:grid-cols-[1.6fr_1fr]">
      <div className="text-center">
        <div className="mx-auto max-w-3xl text-left">
          <WhatsGoingOn events={view.round?.events ?? []} roundNo={view.state.round_no} compact />
          <div className="mt-3"><Favourites note={false} /></div>
        </div>
        <Clock left={left} paused={paused} size="xl" />
        <div className="label text-xl">No talking to other teams</div>
      </div>
      <div>
        <div className="label mb-3 text-lg"><span className="text-up">{view.teams.filter((t) => t.ready).length} locked in</span> · {saved} / {view.teams.length} saved</div>
        <ul className="space-y-2">
          {view.teams.map((t) => (
            <li key={t.id} className="flex min-w-0 items-center gap-4 rounded-md border border-ink-700 bg-ink-850 px-4 py-2.5 text-lg lg:py-3 lg:text-2xl">
              <Led on color={t.ready ? "up" : t.saved ? "amber" : "red"} className="size-4" />
              <span className="flex-1 truncate">{t.name}</span>
              <span className={cx("label text-sm", t.ready ? "text-up" : t.saved ? "text-amber" : "text-down")}>{t.ready ? "locked in" : t.saved ? "saved" : "not saved"}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
