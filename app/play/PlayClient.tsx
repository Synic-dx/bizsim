"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { getMyState, type MyPlan, type MyResults, type MyState } from "@/actions/team";
import { PHASE_LABEL, PLAY_ROUNDS, PRACTICE_ROUNDS, SLOT_CODES, SLOT_LABEL, TOTAL_ROUNDS, isPractice, practiceNo, roundName } from "@/lib/constants";
import { AttackLog, Leaderboard, RevealSlotBoard, SharesTable } from "@/components/game";
import { Favourites, NewsIntro, PastNights, WhatsGoingOn } from "@/components/news";
import {
  Channel, Clock, ColorBars, CountUp, Empty, GenreTag, Led, Money, Notice, OnAir, Panel, StaticBurst, cx, fmt, useCountdown,
} from "@/components/ui";
import { feed, useLive } from "@/components/useLive";
import PlanEditor from "./PlanEditor";
import { SyncButton } from "@/components/SyncButton";

export default function PlayClient({ teamId }: { teamId: string }) {
  const router = useRouter();
  const [gameId, setGameId] = useState<string | null>(null);
  const [fast, setFast] = useState(false);
  const { data: fresh, error, refresh, realtime, syncing, lastSync } = useLive(
    async () => {
      const r = await feed<Awaited<ReturnType<typeof getMyState>>>("me");
      return { r, at: Date.now() };
    },
    { gameId, fast, fastMs: 1500, slowMs: 4000 },
  );

  // A failed refresh must never wipe the screen (or the plan being edited): keep the last good state.
  const lastGood = useRef(fresh);
  if (fresh?.r.ok) lastGood.current = fresh;
  const transient = !!fresh && !fresh.r.ok && fresh.r.error !== "LOGGED_OUT" && !!lastGood.current?.r.ok;
  const data = transient ? lastGood.current : fresh;
  const syncProblem = error ?? (transient && fresh && !fresh.r.ok ? fresh.r.error : null);
  const sync = { syncing, lastSync, realtime, error: syncProblem, onRefresh: refresh };

  const res = data?.r;
  const s = res?.ok ? res.data : null;
  const view = s?.view ?? null;
  const offset = view ? view.serverNow - data!.at : 0;

  useEffect(() => {
    if (res && !res.ok && res.error === "LOGGED_OUT") router.replace("/");
    if (s && !s.joined && s.waiting === "needs_code") router.replace("/join");
  }, [res, s, router]);
  useEffect(() => setGameId(view?.game.id ?? null), [view?.game.id]);
  useEffect(() => setFast(view?.state.phase === "deciding"), [view?.state.phase]);

  if (s && !s.joined) {
    const msg = {
      no_game: { title: "Waiting for the host", body: "You're registered. When the host opens the game, you'll be asked for the code on the big screen. Keep this tab open." },
      needs_code: { title: "Enter the game code", body: "Taking you to the code screen…" },
      started: { title: "The game has started", body: "Joining closed when Round 1 began. Ask an organiser to add your team." },
      inactive: { title: "Team paused", body: "An organiser has paused your team. Ask them if this is a mistake." },
    }[s.waiting ?? "no_game"];
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <div className="max-w-sm text-center">
          <ColorBars className="mx-auto h-16 w-28 rounded-sm" animated />
          <div className="label mt-6 text-amber">{s.team.name}</div>
          <h1 className="display mt-1 text-5xl">{msg.title}</h1>
          <p className="mt-3 text-ink-300">{msg.body}</p>
        </div>
      </div>
    );
  }

  if (!s || !view || !s.me) {
    return (
      <div className="grid min-h-dvh place-items-center p-6">
        <div className="text-center">
          <ColorBars className="mx-auto h-16 w-28 rounded-sm" animated />
          <p className="label mt-4">{res && !res.ok && res.error !== "LOGGED_OUT" ? res.error : error ?? "Tuning in…"}</p>
        </div>
      </div>
    );
  }

  const me = s.me;
  const phase = view.state.phase;
  const rn = view.state.round_no;
  const practice = isPractice(rn);
  const roundLabel = rn === null || rn === undefined ? "Lobby" : practice ? `Practice ${practiceNo(rn)} / ${PRACTICE_ROUNDS}` : `Round ${rn} / ${TOTAL_ROUNDS}`;

  return (
    <div className="min-h-dvh">
      <StaticBurst k={`${phase}-${rn}-${view.state.reveal_slot}`} />
      <TopBar name={s.team.name} channel={me.channel} cash={me.cash} practice={practice} phase={phase} sync={sync} />

      <main className="mx-auto max-w-2xl px-3 pb-10 pt-3">
        <div className="mb-3 flex items-center justify-between px-1">
          <span className="label">{roundLabel}</span>
          <span className="label truncate pl-3">{view.game.name}</span>
        </div>

        {practice && phase !== "lobby" ? <PracticeBanner n={practiceNo(rn!)} /> : null}

        {syncProblem ? <div className="mb-3"><Notice tone="warn">Connection is shaky. Retrying… Your choices are kept.</Notice></div> : null}

        {phase === "lobby" ? <Lobby s={s} /> : null}

        {phase === "ratings" ? (
          <div className="space-y-4">
            <NewsIntro events={view.round?.events ?? []} roundNo={rn} storageKey={`news-${view.game.id}-${rn}`} targetId="news-box" />
            <WhatsGoingOn id="news-box" events={view.round?.events ?? []} roundNo={rn} />
            <Favourites />
            <Notice>Start from the favourites, then adjust for tonight&apos;s news. The exact numbers are revealed after the round locks. Plans open when the host starts the timer.</Notice>
            {view.past?.length ? <PastNights past={view.past} /> : null}
            <SlotCosts rules={view.rules} />
          </div>
        ) : null}

        {phase === "deciding" ? (
          <div className="space-y-3">
            <DecideHeader endsAt={view.state.timer_ends_at} pausedLeft={view.state.timer_paused_left} offset={offset} headline={view.round?.events[0] ?? ""} />
            <WhatsGoingOn events={view.round?.events ?? []} roundNo={rn} compact />
            <Favourites note={false} />
            {view.past?.length ? <PastNights past={view.past} /> : null}
            <PlanEditor view={view} teamId={teamId} cash={me.cash} serverPlan={me.plan} />
          </div>
        ) : null}

        {phase === "locked" ? (
          <div className="space-y-3">
            <Panel className="p-6 text-center" rack>
              <OnAir live={false} label="Locked" />
              <h2 className="display mt-3 text-5xl">Plans locked</h2>
              <p className="mt-2 text-ink-300">Eyes on the big screen. The reveal starts soon.</p>
            </Panel>
            <LockedPlan plan={me.plan} teams={view.teams} />
          </div>
        ) : null}

        {phase === "revealing" && view.reveal ? (
          <div className="space-y-6">
            {view.ratings ? <SharesTable ratings={view.ratings} /> : null}
            {[...view.reveal].reverse().map((slot, i) => (
              <div key={slot.slot} className={cx(i > 0 && "opacity-70")}>
                <RevealSlotBoard slot={slot} highlightTeam={teamId} />
              </div>
            ))}
          </div>
        ) : null}

        {phase === "results" ? (
          <div className="space-y-4">
            {view.ratings ? <SharesTable ratings={view.ratings} /> : null}
            {me.results ? <ProfitCard r={me.results} cash={me.cash} /> : <Empty title="No results">Results for this round are missing. Ask the host.</Empty>}
            {practice ? null : <Standings s={s} teamId={teamId} />}
          </div>
        ) : null}

        {phase === "halftime" ? (
          <div className="space-y-4">
            <Panel className="p-6 text-center" rack>
              <div className="label text-amber">Half-time</div>
              <h2 className="display mt-2 text-5xl sm:text-6xl">You&apos;re #{me.rank ?? "–"}</h2>
              <p className="mt-2 text-ink-300">Halfway there. Take five.</p>
            </Panel>
            <History history={me.history} />
            <Standings s={s} teamId={teamId} />
          </div>
        ) : null}

        {phase === "finished" ? (
          <div className="space-y-4">
            <Panel className="overflow-hidden text-center" rack>
              <ColorBars className="h-3 w-full" />
              <div className="p-8">
                <div className="label text-amber">Final</div>
                <div className="display mt-2 text-[clamp(4.5rem,25vw,7rem)] leading-none">#{me.rank ?? "–"}</div>
                <div className="mt-2 text-2xl"><Money value={view.standings?.find((x) => x.teamId === teamId)?.cash ?? me.cash} /></div>
                <p className="mt-2 text-ink-300">{me.rank === 1 ? "You won Final Round." : "That's a wrap. Thanks for playing."}</p>
              </div>
            </Panel>
            <History history={me.history} />
            <Standings s={s} teamId={teamId} />
          </div>
        ) : null}

        <div className="mt-10 flex justify-center gap-2 text-sm">
          <Link href="/leaderboard" className="key key-ghost min-h-9 px-3">Leaderboard</Link>
        </div>
      </main>
    </div>
  );
}

/** Viewers and show cost per slot: public, unlike the genre shares. */
function SlotCosts({ rules }: { rules: NonNullable<MyState["view"]>["rules"] }) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {SLOT_CODES.map((s) => (
        <div key={s} className="panel p-3">
          <div className="display text-2xl">{SLOT_LABEL[s]}</div>
          <div className="num mt-1 text-xs text-ink-400">{rules.slot_config[s].viewers} viewers · show ₹{rules.slot_config[s].cost} Cr</div>
        </div>
      ))}
    </div>
  );
}

function TopBar({ name, channel, cash, practice, phase, sync }: { name: string; channel: number; cash: number; practice: boolean; phase: string; sync: Parameters<typeof SyncButton>[0] }) {
  return (
    <header className="sticky top-0 z-30 border-b border-ink-700/80 bg-ink-950/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <Channel n={channel} />
          <span className="truncate font-semibold">{name}</span>
        </div>
        <div className="flex items-center gap-3">
          <span className="hidden sm:block">
            <OnAir live={phase === "deciding"} label={PHASE_LABEL[phase as keyof typeof PHASE_LABEL] ?? phase} />
          </span>
          <div className="text-right">
            <div className="label leading-none">{practice ? "Practice cash" : "Cash"}</div>
            <div className="text-lg font-semibold leading-tight text-amber">
              <CountUp value={cash} render={(v) => <Money value={v} />} />
            </div>
          </div>
          <SyncButton {...sync} />
        </div>
      </div>
    </header>
  );
}

function DecideHeader({ endsAt, pausedLeft, offset, headline }: { endsAt: string | null; pausedLeft: number | null; offset: number; headline: string }) {
  const { left, paused } = useCountdown(endsAt, pausedLeft, offset);
  return (
    <div className="sticky top-[57px] z-20 -mx-3 border-b border-ink-700/80 bg-ink-950/90 px-4 py-2 backdrop-blur-md">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <OnAir live={!paused} label={paused ? "Paused" : "Deciding"} />
          <div className="mt-1 truncate text-sm text-ink-300">{headline}</div>
        </div>
        <Clock left={left} paused={paused} />
      </div>
    </div>
  );
}

function Lobby({ s }: { s: MyState }) {
  const view = s.view!;
  const after = view.state.round_no;
  return (
    <div className="space-y-4">
      <Panel className="overflow-hidden" rack>
        <div className="relative">
          <ColorBars className="aspect-[16/9] w-full sm:aspect-[16/7]" animated />
          <div className="absolute inset-x-4 bottom-4 rounded bg-ink-950/85 px-4 py-3 backdrop-blur-sm">
            <div className="label text-amber">{isPractice(after) ? "Practice over" : "Standby"}</div>
            <div className="display text-3xl sm:text-4xl">Waiting for the host</div>
          </div>
        </div>
        <div className="grid gap-px bg-ink-700/70 sm:grid-cols-2">
          <div className="bg-ink-900 p-4">
            <div className="label">Your team</div>
            <ul className="mt-2 space-y-1 text-sm">
              {s.team.members.length ? s.team.members.map((m) => <li key={m.roll_no}>{m.name}</li>) : <li className="text-ink-500">Added by the organisers</li>}
            </ul>
          </div>
          <div className="bg-ink-900 p-4">
            <div className="label">Starting cash</div>
            <div className="mt-1 text-3xl font-semibold"><Money value={view.rules.start_cash} /></div>
            {isPractice(after) ? <div className="mt-1 text-xs text-ink-400">Practice money is wiped. Everyone starts fresh.</div> : null}
          </div>
        </div>
      </Panel>
      <Panel label={`${view.teams.length} channels tuned in`}>
        <ul className="divide-y divide-ink-700/60">
          {view.teams.map((t) => (
            <li key={t.id} className="flex items-center gap-2 px-4 py-2.5 text-sm">
              <Channel n={t.channel} />
              <span className="flex-1 truncate">{t.name}</span>
              <Led on={t.online} title={t.online ? "online" : "offline"} />
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}

function LockedPlan({ plan, teams }: { plan: MyPlan | null; teams: { id: string; name: string }[] }) {
  if (!plan) return <Notice tone="warn">You didn&apos;t save a plan this round, so you air Reruns everywhere.</Notice>;
  return (
    <Panel label="Your locked plan">
      <ul className="divide-y divide-ink-700/60">
        {SLOT_CODES.map((s) => (
          <li key={s} className="flex items-center justify-between px-4 py-2.5 text-sm">
            <span className="display w-16 text-xl">{SLOT_LABEL[s]}</span>
            <GenreTag genre={plan.slots[s].genre} className="flex-1" />
            <span className="num text-ink-400">mkt ₹{plan.slots[s].marketing}</span>
          </li>
        ))}
        {plan.attack ? (
          <li className="flex items-center justify-between px-4 py-2.5 text-sm text-onair">
            <span>Attack</span>
            <span>{teams.find((t) => t.id === plan.attack!.teamId)?.name} · {SLOT_LABEL[plan.attack.slot]}</span>
          </li>
        ) : null}
      </ul>
    </Panel>
  );
}

function ProfitCard({ r, cash }: { r: MyResults; cash: number }) {
  return (
    <Panel className="overflow-hidden" rack>
      <div className="p-5 pb-3">
        <div className="label">{roundName(r.round_no)} profit{isPractice(r.round_no) ? " (practice, not counted)" : ""}</div>
        <div className={cx("display mt-1 text-6xl sm:text-7xl", r.total >= 0 ? "text-up" : "text-down")}>
          <CountUp value={r.total} duration={1200} render={(v) => <Money value={v} sign />} />
        </div>
        <div className="mt-1 text-sm text-ink-300">New cash <Money value={cash} className="font-semibold text-amber" /></div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="label border-y border-ink-700/70">
              <th className="px-4 py-2 text-left font-medium">Slot</th>
              <th className="px-2 py-2 text-left font-medium">Show</th>
              <th className="px-2 py-2 text-right font-medium">Viewers</th>
              <th className="hidden px-2 py-2 text-right font-medium sm:table-cell">Cost</th>
              <th className="hidden px-2 py-2 text-right font-medium sm:table-cell">Mkt</th>
              <th className="px-4 py-2 text-right font-medium">Profit</th>
            </tr>
          </thead>
          <tbody className="num">
            {r.rows.map((row, i) => (
              <tr key={row.slot} className="animate-rise border-b border-ink-700/50" style={{ animationDelay: `${i * 80}ms` }}>
                <td className="display whitespace-nowrap px-4 py-2.5 align-top text-lg">{SLOT_LABEL[row.slot]}</td>
                <td className="px-2 py-2.5 font-sans">
                  <GenreTag genre={row.genre} />
                  {row.genre ? (
                    <div className="num mt-0.5 text-[11px] text-ink-400 sm:hidden">
                      show −{fmt(row.show_cost)}{row.marketing ? ` · mkt −${fmt(row.marketing)}` : ""}
                    </div>
                  ) : null}
                  {row.attacked ? <div className="mt-0.5 text-[11px] text-onair">Attacked by {row.attackedBy.join(", ")} · from {fmt(row.before)}</div> : null}
                </td>
                <td className="px-2 py-2.5 text-right">{fmt(row.viewers)}</td>
                <td className="hidden px-2 py-2.5 text-right text-ink-400 sm:table-cell">{row.show_cost ? `−${fmt(row.show_cost)}` : "0"}</td>
                <td className="hidden px-2 py-2.5 text-right text-ink-400 sm:table-cell">{row.marketing ? `−${fmt(row.marketing)}` : "0"}</td>
                <td className="px-4 py-2.5 text-right"><Money value={row.profit} sign /></td>
              </tr>
            ))}
            {r.attackCost ? (
              <tr className="border-b border-ink-700/50">
                <td className="px-4 py-2.5 font-sans text-onair" colSpan={3}>Your attack ad</td>
                <td className="hidden sm:table-cell" colSpan={2} />
                <td className="px-4 py-2.5 text-right"><Money value={-r.attackCost} sign /></td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </Panel>
  );
}

function History({ history }: { history: { round_no: number; total: number }[] }) {
  if (!history.length) return null;
  const max = Math.max(1, ...history.map((h) => Math.abs(h.total)));
  return (
    <Panel label="Night by night">
      <div className="flex h-36 items-center gap-2 px-4 py-3">
        {PLAY_ROUNDS.map((n) => {
          const h = history.find((x) => x.round_no === n);
          const v = h?.total ?? 0;
          return (
            <div key={n} className="flex h-full flex-1 flex-col items-center">
              <div className="relative w-full flex-1">
                <div className="absolute inset-x-0 top-1/2 h-px bg-ink-600" />
                {h ? (
                  <div
                    className={cx("absolute inset-x-1 rounded-sm animate-pop", v >= 0 ? "bg-up/80" : "bg-down/80")}
                    style={v >= 0 ? { bottom: "50%", height: `${(v / max) * 50}%` } : { top: "50%", height: `${(-v / max) * 50}%` }}
                  />
                ) : null}
              </div>
              <span className="label mt-1">R{n}</span>
              <span className={cx("num text-[10px]", v > 0 ? "text-up" : v < 0 ? "text-down" : "text-ink-500")}>{h ? fmt(v) : "–"}</span>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

function Standings({ s, teamId }: { s: MyState; teamId: string }) {
  const view = s.view!;
  if (!view.standings) return null;
  return (
    <>
      <Panel label="Leaderboard">
        <div className="p-2">
          <Leaderboard rows={view.standings} highlightTeam={teamId} />
        </div>
      </Panel>
      {view.attacks?.length ? (
        <Panel label="Attack log">
          <div className="p-4"><AttackLog attacks={view.attacks} /></div>
        </Panel>
      ) : null}
    </>
  );
}

/** Shown on every practice screen so nobody thinks it counts. */
function PracticeBanner({ n }: { n: number }) {
  return (
    <div className="mb-3 flex items-start gap-3 rounded-md border border-amber/50 bg-amber/[0.08] px-4 py-3">
      <span className="label mt-0.5 shrink-0 rounded bg-amber px-2 py-0.5 text-ink-950">Practice {n}/{PRACTICE_ROUNDS}</span>
      <p className="text-sm text-ink-200">Practice only: nothing here counts and the leaderboard won&apos;t change. Real money and scoring start in Round 1.</p>
    </div>
  );
}
