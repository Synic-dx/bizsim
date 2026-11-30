"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { publicLeaderboard } from "@/actions/public";
import { AttackLog, Leaderboard } from "@/components/game";
import { Empty, Logo, Panel } from "@/components/ui";
import { feed, useLive } from "@/components/useLive";

export default function LeaderboardPage() {
  const [gameId, setGameId] = useState<string | null>(null);
  const { data: wrap } = useLive(async () => ({ lb: await feed<Awaited<ReturnType<typeof publicLeaderboard>>>("public-leaderboard") }), { gameId, slowMs: 5000 });
  const data = wrap?.lb;
  useEffect(() => setGameId(data?.game.id ?? null), [data?.game.id]);
  return (
    <main className="mx-auto min-h-dvh max-w-5xl px-5 pb-20 pt-5 sm:px-8">
      <nav className="flex items-center justify-between">
        <Logo />
        <Link href="/play" className="key key-ghost min-h-9 px-3 text-sm">My channel</Link>
      </nav>
      <h1 className="display mt-10 text-5xl sm:text-6xl">Leaderboard</h1>
      {!wrap ? <p className="mt-6 text-ink-400">Loading…</p> : null}
      {wrap && (!data || !data.standings.length) ? <Empty title="No game yet">The board fills up once teams join a game.</Empty> : null}
      {data ? (
        <>
          <p className="mt-2 text-ink-300">
            {data.game.name} · {data.game.status === "finished" ? "Final" : data.round ? `After round ${data.round}` : "Not started"}
          </p>
          <div className="mt-8 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
            <Leaderboard rows={data.standings} />
            <Panel label="Attack log" className="h-fit">
              <div className="p-4">
                <AttackLog attacks={data.attacks} />
              </div>
            </Panel>
          </div>
        </>
      ) : null}
    </main>
  );
}
