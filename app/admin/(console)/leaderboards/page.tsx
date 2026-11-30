"use client";

import { useEffect, useState } from "react";
import { getLeaderboards } from "@/actions/admin";
import { NeedGame, PageHead, useAdmin } from "@/components/admin/kit";
import { Leaderboard } from "@/components/game";
import { Channel, Empty, Money, Panel, cx, fmt } from "@/components/ui";
import { feed, useLive } from "@/components/useLive";
import { PLAY_ROUNDS, ROUND_NOS, roundName, roundShort } from "@/lib/constants";

type Data = NonNullable<Awaited<ReturnType<typeof getLeaderboards>> extends infer R ? (R extends { ok: true; data: infer D } ? D : never) : never>;

export default function LeaderboardsPage() {
  const { game } = useAdmin();
  const { data: res } = useLive(async () => (game ? await feed<Awaited<ReturnType<typeof getLeaderboards>>>("leaderboards", { game: game.id }) : null), { gameId: game?.id, slowMs: 4000 });
  const data: Data | null = res && res.ok ? res.data : null;
  const [round, setRound] = useState<number | null>(null);

  // default to the latest round that has results
  useEffect(() => {
    if (!data || round !== null) return;
    const done = ROUND_NOS.filter((n) => data.byRound[n] && data.byRound[n].status !== "upcoming");
    setRound(done.length ? done[done.length - 1] : 1);
  }, [data, round]);

  if (!game) return <NeedGame />;
  if (res && !res.ok) return <PageHead title="Leaderboards" sub={res.error} />;
  if (!data) return <PageHead title="Leaderboards" sub="Loading…" />;

  const sel = round !== null ? data.byRound[round] : undefined;
  const maxAbs = Math.max(1, ...data.overall.flatMap((s) => PLAY_ROUNDS.map((r) => Math.abs(s.perRound[r] ?? 0))));

  return (
    <div>
      <PageHead title="Leaderboards" sub={`${data.game.name} · whole game and every round. Updates live.`} />

      <div className="grid gap-4 xl:grid-cols-[1fr_1.15fr]">
        {/* Whole game */}
        <Panel label="Whole game · cash after published rounds">
          <div className="p-2">{data.overall.length ? <Leaderboard rows={data.overall} /> : <Empty title="No teams yet" />}</div>
        </Panel>

        {/* One round */}
        <Panel
          label={round === null ? "Round" : `${roundName(round)} · ${sel ? sel.status : "no data"}`}
          right={
            <div className="flex flex-wrap gap-1">
              {ROUND_NOS.map((n) => {
                const st = data.byRound[n]?.status;
                return (
                  <button
                    key={n}
                    onClick={() => setRound(n)}
                    title={st ?? "no data"}
                    className={cx(
                      "num min-w-8 rounded px-1.5 py-1 text-[11px]",
                      round === n ? "bg-paper text-ink-950" : st === "published" ? "bg-ink-700 text-ink-100" : st === "locked" ? "bg-amber/20 text-amber" : "text-ink-500",
                    )}
                  >
                    {n < 1 ? roundShort(n) : n}
                  </button>
                );
              })}
            </div>
          }
        >
          {!sel || sel.status === "upcoming" ? (
            <Empty title="Not played yet">This round hasn&apos;t been locked and scored.</Empty>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[32rem] text-sm">
                <thead>
                  <tr className="label border-b border-ink-700/70">
                    <th className="px-4 py-2 text-left font-medium">#</th>
                    <th className="px-2 py-2 text-left font-medium">Team</th>
                    <th className="px-2 py-2 text-right font-medium">Viewers</th>
                    <th className="px-2 py-2 text-right font-medium">Revenue</th>
                    <th className="px-2 py-2 text-right font-medium">Costs</th>
                    <th className="px-4 py-2 text-right font-medium">Round profit</th>
                  </tr>
                </thead>
                <tbody>
                  {sel.rows.map((r, i) => (
                    <tr key={r.teamId} className="animate-rise border-b border-ink-700/50" style={{ animationDelay: `${i * 30}ms` }}>
                      <td className={cx("display px-4 py-2.5 text-2xl", r.rank === 1 ? "text-amber" : "text-ink-300")}>{r.rank}</td>
                      <td className="px-2 py-2.5"><span className="flex items-center gap-2"><Channel n={r.channel} />{r.name}</span></td>
                      <td className="num px-2 py-2.5 text-right">{fmt(r.viewers)}</td>
                      <td className="px-2 py-2.5 text-right"><Money value={r.revenue} /></td>
                      <td className="px-2 py-2.5 text-right text-ink-400"><Money value={-r.costs} /></td>
                      <td className="px-4 py-2.5 text-right font-semibold"><Money value={r.profit} sign /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {sel.status === "locked" ? <p className="px-4 py-2 text-xs text-amber">Scored but not published yet. Teams don&apos;t see these numbers until you publish.</p> : null}
            </div>
          )}
        </Panel>
      </div>

      {/* Round-by-round grid */}
      <Panel label="Profit by round (published rounds)" className="mt-4">
        {!data.overall.length ? (
          <Empty title="No teams yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[60rem] text-xs">
              <thead>
                <tr className="label border-b border-ink-700/70">
                  <th className="sticky left-0 bg-ink-900 px-4 py-2 text-left font-medium">Team</th>
                  {PLAY_ROUNDS.map((r) => <th key={r} className="px-1.5 py-2 text-right font-medium">R{r}</th>)}
                  <th className="px-3 py-2 text-right font-medium">Viewers</th>
                  <th className="px-4 py-2 text-right font-medium">Cash</th>
                </tr>
              </thead>
              <tbody>
                {data.overall.map((s) => (
                  <tr key={s.teamId} className="border-b border-ink-700/50">
                    <td className="sticky left-0 bg-ink-900 px-4 py-2 text-sm">
                      <span className="flex items-center gap-2"><span className="num w-5 text-ink-500">{s.rank}</span>{s.name}</span>
                    </td>
                    {PLAY_ROUNDS.map((r) => {
                      const v = s.perRound[r];
                      return (
                        <td key={r} className="num px-1.5 py-2 text-right" style={v ? { background: `color-mix(in oklab, ${v >= 0 ? "var(--color-up)" : "var(--color-down)"} ${Math.round((Math.abs(v) / maxAbs) * 28)}%, transparent)` } : undefined}>
                          {v === undefined ? <span className="text-ink-600">·</span> : <span className={v >= 0 ? "text-up" : "text-down"}>{v >= 0 ? "+" : "−"}{fmt(Math.abs(v))}</span>}
                        </td>
                      );
                    })}
                    <td className="num px-3 py-2 text-right text-ink-300">{fmt(s.totalViewers)}</td>
                    <td className="px-4 py-2 text-right text-sm font-semibold"><Money value={s.cash} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
}
