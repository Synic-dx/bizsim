"use client";

import { useAutoReload } from "@/components/useLive";
import { promptBox } from "@/components/dialogs";
import { useEffect, useState } from "react";
import { adjustCash, deleteLedgerRow, getResultsData, rescoreRound } from "@/actions/admin";
import { askReason, NeedGame, PageHead, useAdmin } from "@/components/admin/kit";
import { Leaderboard } from "@/components/game";
import { Button, Channel, Empty, GenreTag, Money, Panel, cx, fmt } from "@/components/ui";
import { ROUND_NOS, roundShort, SLOT_CODES, SLOT_LABEL, type GenreCode, type SlotCode } from "@/lib/constants";

type Data = NonNullable<Awaited<ReturnType<typeof getResultsData>> extends infer R ? (R extends { ok: true; data: infer D } ? D : never) : never>;

export default function ResultsAdmin() {
  const { game, run } = useAdmin();
  const [data, setData] = useState<Data | null>(null);
  const [round, setRound] = useState<number>(1);
  const [ledgerTeam, setLedgerTeam] = useState<string>("");

  const load = async () => {
    if (!game) return;
    const d = await run(getResultsData(game.id));
    if (d) setData(d);
  };
  useEffect(() => { load(); }, [game?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useAutoReload(game?.id, load);

  if (!game) return <NeedGame />;
  if (!data) return <PageHead title="Results & money" sub="Loading…" />;

  const r = data.rounds.find((x) => x.round_no === round);
  const rows = r ? (data.results as { round_id: string; team_id: string; slot_code: SlotCode; genre_code: GenreCode | null; viewers: number; viewers_before_attack: number; attacked: boolean; revenue: number; show_cost: number; marketing: number; profit: number }[]).filter((x) => x.round_id === r.id) : [];
  const ledger = data.ledger.filter((l) => !ledgerTeam || l.team_id === ledgerTeam);
  const nameOf = (id: string) => data.teams.find((t) => t.id === id)?.name ?? "?";

  return (
    <div>
      <PageHead title="Results & money" sub="Every slot result, the full cash ledger, and manual adjustments." />

      <div className="grid gap-4 xl:grid-cols-[1fr_1.3fr]">
        <Panel label="Standings (published rounds)">
          <div className="p-2">{data.standings.length ? <Leaderboard rows={data.standings} /> : <Empty title="No teams" />}</div>
        </Panel>

        <Panel label="Cash by team">
          <div className="overflow-x-auto">
          <table className="w-full min-w-[34rem] text-sm">
            <thead>
              <tr className="label border-b border-ink-700/70">
                <th className="px-4 py-2 text-left font-medium">Team</th>
                <th className="px-2 py-2 text-right font-medium">Spendable</th>
                <th className="px-2 py-2 text-right font-medium">Board</th>
                <th className="px-2 py-2 text-right font-medium">Practice</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {data.teams.map((t) => (
                <tr key={t.id} className="border-b border-ink-700/50">
                  <td className="px-4 py-2"><span className="flex items-center gap-2"><Channel n={t.channel} />{t.name}</span></td>
                  <td className="px-2 py-2 text-right"><Money value={t.spend} /></td>
                  <td className="px-2 py-2 text-right"><Money value={t.board} /></td>
                  <td className="px-2 py-2 text-right text-ink-400"><Money value={t.practice} /></td>
                  <td className="px-4 py-2 text-right">
                    <Button
                      variant="ghost"
                      className="min-h-8 px-2 text-xs"
                      onClick={async () => {
                        const a = await promptBox(`Adjust ${t.name}'s cash by how much? (negative for a penalty)`, "-10");
                        if (!a) return;
                        const reason = await askReason(`Adjust cash by ₹${a} Cr`);
                        if (!reason) return;
                        await run(adjustCash(game.id, t.id, Number(a), reason), "Cash adjusted");
                        load();
                      }}
                    >
                      Adjust cash
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        </Panel>
      </div>

      <Panel
        className="mt-4"
        label="Slot results"
        right={
          <div className="flex flex-wrap items-center gap-1.5">
            {ROUND_NOS.map((n) => {
              const rr = data.rounds.find((x) => x.round_no === n);
              return (
                <button key={n} onClick={() => setRound(n)} className={cx("rounded px-2.5 py-1 text-xs", round === n ? "bg-paper text-ink-950" : rr?.locked ? "bg-ink-700 text-ink-200" : "text-ink-500")}>
                  {roundShort(n)}
                </button>
              );
            })}
            {r ? (
              <Button variant="ghost" className="min-h-8 px-2 text-xs" onClick={async () => { const reason = await askReason(`Re-run scoring for round ${round}`); if (reason) { await run(rescoreRound(game.id, round, reason), "Re-scored"); load(); } }}>Re-score</Button>
            ) : null}
          </div>
        }
      >
        {!rows.length ? (
          <Empty title="No results">This round hasn&apos;t been locked and scored yet.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-sm">
              <thead>
                <tr className="label border-b border-ink-700/70">
                  <th className="px-4 py-2 text-left font-medium">Team</th>
                  {SLOT_CODES.map((s) => <th key={s} className="px-2 py-2 text-left font-medium">{SLOT_LABEL[s]}</th>)}
                  <th className="px-4 py-2 text-right font-medium">Slots total</th>
                </tr>
              </thead>
              <tbody>
                {data.teams.map((t) => {
                  const tr = rows.filter((x) => x.team_id === t.id);
                  if (!tr.length) return null;
                  return (
                    <tr key={t.id} className="border-b border-ink-700/50 align-top">
                      <td className="px-4 py-2">{t.name}</td>
                      {SLOT_CODES.map((s) => {
                        const x = tr.find((y) => y.slot_code === s);
                        return (
                          <td key={s} className="px-2 py-2 text-xs">
                            {x ? (
                              <>
                                <GenreTag genre={x.genre_code} />
                                {x.genre_code ? (
                                  <div className="num mt-0.5 text-ink-400">
                                    {fmt(Number(x.viewers))}v{x.attacked ? <span className="text-onair"> (hit, {fmt(Number(x.viewers_before_attack))})</span> : null} · mkt {fmt(Number(x.marketing))} · <Money value={Number(x.profit)} sign />
                                  </div>
                                ) : null}
                              </>
                            ) : null}
                          </td>
                        );
                      })}
                      <td className="px-4 py-2 text-right"><Money value={tr.reduce((a, x) => a + Number(x.profit), 0)} sign /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel
        className="mt-4"
        label="Ledger"
        right={
          <select className="field min-h-8 w-44 text-xs sm:w-56" value={ledgerTeam} onChange={(e) => setLedgerTeam(e.target.value)}>
            <option value="">All teams</option>
            {data.teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        }
      >
        <div className="max-h-[50vh] overflow-auto">
          <table className="w-full min-w-[40rem] text-sm">
            <thead className="sticky top-0 bg-ink-850">
              <tr className="label">
                <th className="px-4 py-2 text-left font-medium">When</th>
                <th className="px-2 py-2 text-left font-medium">Team</th>
                <th className="px-2 py-2 text-left font-medium">Round</th>
                <th className="px-2 py-2 text-left font-medium">Kind</th>
                <th className="px-2 py-2 text-right font-medium">Amount</th>
                <th className="px-2 py-2 text-left font-medium">Note</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {ledger.map((l) => (
                <tr key={l.id} className="border-t border-ink-700/50">
                  <td className="num px-4 py-1.5 text-xs text-ink-400">{new Date(l.created_at).toLocaleTimeString()}</td>
                  <td className="px-2 py-1.5">{nameOf(l.team_id)}</td>
                  <td className="num px-2 py-1.5 text-ink-400">{l.round_no ?? "—"}</td>
                  <td className="px-2 py-1.5"><span className={cx("label", l.kind === "admin_fix" && "text-amber")}>{l.kind}</span></td>
                  <td className="px-2 py-1.5 text-right"><Money value={Number(l.amount)} sign /></td>
                  <td className="px-2 py-1.5 text-xs text-ink-300">{l.note}</td>
                  <td className="px-4 py-1.5 text-right">
                    <button className="text-xs text-ink-500 hover:text-down" onClick={async () => { const reason = await askReason("Delete this ledger row"); if (reason) { await run(deleteLedgerRow(game.id, l.id, reason), "Row deleted"); load(); } }}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
