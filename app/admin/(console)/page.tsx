"use client";

import { useOrigin } from "@/components/useOrigin";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getAppSettings, getLiveControl, setRegistration } from "@/actions/admin";
import { NeedGame, PageHead, StatusPill, useAdmin } from "@/components/admin/kit";
import { Button, Led, Panel, cx } from "@/components/ui";
import { PHASE_LABEL, roundName } from "@/lib/constants";
import { feed, useLive } from "@/components/useLive";

export default function Overview() {
  const { game, run } = useAdmin();
  const [regOpen, setRegOpen] = useState<boolean | null>(null);
  useEffect(() => {
    run(getAppSettings()).then((s) => s && setRegOpen(s.registration_open));
  }, [run]);
  const { data } = useLive(async () => (game ? await feed<Awaited<ReturnType<typeof getLiveControl>>>("control", { game: game.id }) : null), { gameId: game?.id, slowMs: 3000 });
  const live = data?.ok ? data.data : null;
  const online = live?.view.teams.filter((t) => t.online).length ?? 0;
  const origin = useOrigin();

  return (
    <div>
      <PageHead title="Overview" sub="The state of the selected game at a glance." />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Phase" value={live ? PHASE_LABEL[live.view.state.phase] : "—"} />
        <Stat label="Round" value={live?.view.state.round_no == null ? "—" : live.view.state.round_no < 1 ? roundName(live.view.state.round_no) : String(live.view.state.round_no)} />
        <Stat label="Teams joined" value={String(live?.teams.length ?? 0)} />
        <Stat label="Online now" value={String(online)} led={online > 0} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel label="Registration" pad>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-lg font-semibold">
                <Led on color={regOpen ? "up" : "red"} /> {regOpen === null ? "…" : regOpen ? "Open" : "Closed"}
              </div>
              <p className="text-sm text-ink-400">Global switch. Teams can only register while it&apos;s open.</p>
            </div>
            <Button
              variant={regOpen ? "red" : "primary"}
              disabled={regOpen === null}
              onClick={async () => {
                const ok = await run(setRegistration(!regOpen), regOpen ? "Registration closed" : "Registration opened");
                if (ok !== undefined) setRegOpen(!regOpen);
              }}
            >
              {regOpen ? "Close registration" : "Open registration"}
            </Button>
          </div>
        </Panel>

        {game ? (
          <Panel label="Selected game" pad>
            <div className="flex items-center justify-between">
              <div className="display text-3xl">{game.name}</div>
              <StatusPill status={game.status} />
            </div>
            <div className="mt-3 space-y-1.5 text-sm">
              <Row k="Code" v={<span className="num font-semibold tracking-[0.15em] text-amber">{game.code}</span>} />
              <Row k="Big screen" v={<a className="text-amber underline" target="_blank" href={`/screen/${game.code}?key=${game.screen_key}`}>{`${origin}/screen/${game.code}?key=…`}</a>} />
              <Row k="Team app" v={<a className="text-amber underline" target="_blank" href="/">{origin}</a>} />
            </div>
            <div className="mt-4 flex gap-2">
              <Link href="/admin/live" className="key key-red">Go to Live control</Link>
              <Link href="/admin/games" className="key">Manage games</Link>
            </div>
          </Panel>
        ) : (
          <NeedGame />
        )}
      </div>

      {live ? (
        <Panel label="Teams in this game" className="mt-6">
          <div className="grid overflow-hidden rounded-b-[10px] sm:grid-cols-2 lg:grid-cols-4">
            {live.teams.map((t) => (
              <div key={t.id} className="-mb-px -mr-px flex items-center gap-2 border-b border-r border-ink-700/50 px-4 py-3 text-sm">
                <Led on={!!live.view.teams.find((x) => x.id === t.id)?.online} />
                <span className={cx("flex-1 truncate", !t.is_active && "text-ink-500 line-through")}>{t.name}</span>
                <span className="num text-ink-400">₹{t.cash}</span>
              </div>
            ))}
          </div>
        </Panel>
      ) : null}

      <Panel label="Event-day checklist" className="mt-6" pad>
        <ol className="list-decimal space-y-1.5 pl-5 text-sm text-ink-300">
          <li>Registration closed and the team list checked.</li>
          <li>Dry run game finished; the real game created and opened. Its code is on the big screen.</li>
          <li>All 7 rounds of data saved (every slot at 100%) and previewed.</li>
          <li>Settings checked, then locked (they lock when Round 1 starts).</li>
          <li>Big screen link open on the projector; a second admin logged in on a backup laptop.</li>
          <li>Mobile hotspot ready in case the Wi-Fi goes down.</li>
        </ol>
      </Panel>
    </div>
  );
}

function Stat({ label, value, led }: { label: string; value: string; led?: boolean }) {
  return (
    <div className="panel p-4">
      <div className="label">{label}</div>
      <div className="display mt-1 flex items-center gap-2 text-3xl sm:text-4xl">
        {led !== undefined ? <Led on={led} /> : null}
        {value}
      </div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="shrink-0 whitespace-nowrap text-ink-400">{k}</span>
      <span className="min-w-0 truncate">{v}</span>
    </div>
  );
}
