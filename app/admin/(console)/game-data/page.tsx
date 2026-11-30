"use client";

import { confirmBox } from "@/components/dialogs";
import { useEffect, useState } from "react";
import { copyRatings, getGameData, loadSampleNights, saveRoundData } from "@/actions/admin";
import { askReason, NeedGame, PageHead, useAdmin } from "@/components/admin/kit";
import { RatingsGrid } from "@/components/game";
import { WhatsGoingOn } from "@/components/news";
import { Button, Field, Notice, Panel, cx } from "@/components/ui";
import { FIRST_ROUND, GENRES, GENRE_CODES, ROUND_NOS, roundName, SLOT_CODES, SLOT_LABEL, emptyRatings, splitEvents, type GenreCode, type Ratings } from "@/lib/constants";
import { rulesOf } from "@/lib/rules-client";

type RoundData = { round_no: number; headline: string; spike: GenreCode | null; ratings: Ratings | null; shown: boolean; locked: boolean; published: boolean };

export default function GameDataPage() {
  const { game, games, run } = useAdmin();
  const [rounds, setRounds] = useState<RoundData[] | null>(null);
  const [sel, setSel] = useState<number>(FIRST_ROUND); // a round number (-1, 0 practice; 1..7)
  const [headline, setHeadline] = useState("");
  const [spike, setSpike] = useState<GenreCode | null>(null);
  const [grid, setGrid] = useState<Ratings>(emptyRatings());
  const [dirty, setDirty] = useState(false);

  const load = async () => {
    if (!game) return;
    const d = await run(getGameData(game.id));
    if (d) setRounds(d);
  };
  useEffect(() => { load(); }, [game?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const r = rounds?.find((x) => x.round_no === sel);
    if (!r) return;
    setHeadline(r.headline);
    setSpike(r.spike);
    setGrid(r.ratings ? structuredClone(r.ratings) : emptyRatings());
    setDirty(false);
  }, [rounds, sel]);

  if (!game) return <NeedGame />;
  const cur = rounds?.find((x) => x.round_no === sel);
  const totals = SLOT_CODES.map((s) => GENRE_CODES.reduce((a, g) => a + (grid[s][g] || 0), 0));
  const valid = totals.every((t) => t === 100) && SLOT_CODES.every((s) => GENRE_CODES.every((g) => Number.isInteger(grid[s][g]) && grid[s][g] >= 0));
  const otherGames = games.filter((g) => g.id !== game.id);

  return (
    <div>
      <PageHead
        title="Game data"
        sub="For each round: what's going on (teams see this) and the genre shares behind it (hidden until the reveal). Every slot must total exactly 100%. New games come with the default nights filled in."
        right={
          <>
            <Button onClick={async () => { if (await confirmBox("Reset every round that hasn't been shown to the default nights?")) { await run(loadSampleNights(game.id), "Default nights loaded"); load(); } }}>Reset to default nights</Button>
            {otherGames.length ? (
              <select
                className="field min-h-11 w-full text-sm sm:w-56"
                value=""
                onChange={async (e) => {
                  if (!e.target.value) return;
                  if (!await confirmBox("Copy all rounds' ratings from that game? Rounds already shown here are skipped.")) return;
                  const n = await run(copyRatings(e.target.value, game.id));
                  if (n !== undefined) { load(); }
                }}
              >
                <option value="">Copy ratings from…</option>
                {otherGames.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            ) : null}
          </>
        }
      />

      <div className="mb-4 flex flex-wrap gap-1.5">
        {(rounds ?? ROUND_NOS.map((i) => ({ round_no: i }) as RoundData)).map((r) => {
          const ok = r.ratings && SLOT_CODES.every((s) => GENRE_CODES.reduce((a, g) => a + r.ratings![s][g], 0) === 100);
          return (
            <button
              key={r.round_no}
              onClick={async () => { if (!dirty || await confirmBox({ title: "Discard unsaved changes?", ok: "Discard", tone: "danger" })) setSel(r.round_no); }}
              className={cx("flex items-center gap-2 rounded-md border px-3.5 py-2 text-sm transition-colors", sel === r.round_no ? "border-amber bg-amber/10 text-paper" : "border-ink-700 bg-ink-850 text-ink-300 hover:border-ink-500")}
            >
              <span className={cx("size-1.5 rounded-full", ok ? "bg-up" : "bg-ink-600")} />
              {roundName(r.round_no)}
              {r.shown ? <span className="label text-[9px] text-amber">shown</span> : null}
            </button>
          );
        })}
      </div>

      {cur?.shown ? <div className="mb-4"><Notice tone="warn">These ratings have already been shown to teams. You can still edit (admin power), but you&apos;ll be asked for a reason, and you should re-run scoring if the round was already locked.</Notice></div> : null}

      <div className="grid gap-4 2xl:grid-cols-[1fr_1fr]">
        <Panel label="Edit" pad>
          <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
            <Field label="What's going on (one per line)" hint="Teams see these instead of the numbers. Make sure the shares below match them.">
              <textarea className="field min-h-[110px]" value={headline} onChange={(e) => { setHeadline(e.target.value); setDirty(true); }} placeholder={["Cricket World Cup final tonight", "Stock market crash wipes out savings", "Stand-up special goes viral"].join("\n")} />
            </Field>
            <Field label="Spiking genre">
              <select className="field" value={spike ?? ""} onChange={(e) => { setSpike((e.target.value || null) as GenreCode | null); setDirty(true); }}>
                <option value="">None (mixed night)</option>
                {GENRE_CODES.map((g) => <option key={g} value={g}>{GENRES[g].name}</option>)}
              </select>
            </Field>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[30rem] text-sm">
              <thead>
                <tr className="label">
                  <th className="py-2 text-left font-medium">Genre</th>
                  {SLOT_CODES.map((s) => <th key={s} className="py-2 text-center font-medium">{SLOT_LABEL[s]}</th>)}
                </tr>
              </thead>
              <tbody>
                {GENRE_CODES.map((g) => (
                  <tr key={g} className="border-t border-ink-700/50">
                    <td className="py-1.5 pr-2"><span className="flex items-center gap-2"><span className="size-2.5 rounded-[2px]" style={{ background: GENRES[g].color }} />{GENRES[g].name}</span></td>
                    {SLOT_CODES.map((s) => (
                      <td key={s} className="px-1 py-1.5">
                        <input
                          type="number"
                          step={1}
                          min={0}
                          max={100}
                          value={grid[s][g]}
                          onChange={(e) => { const v = Math.max(0, Math.min(100, Number(e.target.value) || 0)); setGrid((G) => ({ ...G, [s]: { ...G[s], [g]: v } })); setDirty(true); }}
                          className={cx("field num min-h-9 text-center", !Number.isInteger(grid[s][g]) && "border-down")}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
                <tr className="border-t border-ink-600">
                  <td className="py-2 label">Total</td>
                  {totals.map((t, i) => (
                    <td key={i} className={cx("num py-2 text-center font-semibold", t === 100 ? "text-up" : "text-down")}>{t}%</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button
              variant="primary"
              disabled={!valid}
              onClick={async () => {
                let reason: string | undefined;
                if (cur?.shown) { const r = await askReason("Edit ratings that were already shown"); if (!r) return; reason = r; }
                const ok = await run(saveRoundData(game.id, sel, headline, spike, grid, reason), "Saved");
                if (ok !== undefined) load();
              }}
            >
              Save {roundName(sel).toLowerCase()}
            </Button>
            <select
              className="field min-h-11 w-44 text-sm"
              value=""
              onChange={(e) => {
                const r = rounds?.find((x) => x.round_no === Number(e.target.value));
                if (r?.ratings) { setGrid(structuredClone(r.ratings)); setDirty(true); }
              }}
            >
              <option value="">Copy from round…</option>
              {rounds?.filter((r) => r.round_no !== sel && r.ratings).map((r) => <option key={r.round_no} value={r.round_no}>{roundName(r.round_no)}</option>)}
            </select>
            {!valid ? <span className="text-sm text-down">Every slot must total exactly 100%.</span> : dirty ? <span className="text-sm text-amber">Unsaved changes</span> : null}
          </div>
        </Panel>

        <Panel label="Preview" pad>
          <div className="label mb-2">What teams see when the round starts</div>
          <WhatsGoingOn events={splitEvents(headline)} roundNo={sel} />
          <div className="label mb-2 mt-5 text-onair">Hidden shares · revealed after the round locks</div>
          <RatingsGrid ratings={grid} rules={rulesOf(game)} spike={spike} />
        </Panel>
      </div>
    </div>
  );
}
