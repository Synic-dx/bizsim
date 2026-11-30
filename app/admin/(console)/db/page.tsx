"use client";

import { notify } from "@/components/dialogs";
import { useEffect, useState } from "react";
import { dbDelete, dbInsert, dbSelect, dbTables, dbUpdate, runSql } from "@/actions/admin";
import { askReason, Modal, PageHead, useAdmin } from "@/components/admin/kit";
import { Button, Notice, Panel, cx } from "@/components/ui";

const PAGE = 100;

export default function DbPage() {
  const { run } = useAdmin();
  const [tables, setTables] = useState<Record<string, string[]>>({});
  const [table, setTable] = useState("teams");
  const [rows, setRows] = useState<Record<string, unknown>[]>([]);
  const [count, setCount] = useState(0);
  const [offset, setOffset] = useState(0);
  const [filterCol, setFilterCol] = useState("");
  const [filterVal, setFilterVal] = useState("");
  const [edit, setEdit] = useState<{ row: Record<string, unknown> | null; text: string } | null>(null);
  const [sql, setSql] = useState("select * from game_state");
  const [sqlOut, setSqlOut] = useState<{ rows?: Record<string, unknown>[]; ok?: boolean; row_count?: number } | null>(null);

  useEffect(() => { run(dbTables()).then((t) => t && setTables(t)); }, [run]);
  const load = async () => {
    const d = await run(dbSelect(table, { limit: PAGE, offset, filterCol: filterCol || undefined, filterVal: filterVal || undefined }));
    if (d) { setRows(d.rows); setCount(d.count); }
  };
  useEffect(() => { load(); }, [table, offset]); // eslint-disable-line react-hooks/exhaustive-deps

  const keys = tables[table] ?? [];
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const keyOf = (r: Record<string, unknown>) => Object.fromEntries(keys.map((k) => [k, r[k]]));

  return (
    <div>
      <PageHead title="Database" sub="Raw access to every table. Full power: every write is logged with a reason. Be careful." />
      <Notice tone="warn">Edits here bypass the game rules. Prefer the dedicated pages; use this to fix anything they can&apos;t.</Notice>

      <div className="mt-4 grid gap-4 xl:grid-cols-[13rem_1fr]">
        <Panel label="Tables" className="h-fit">
          <ul className="flex gap-1 overflow-x-auto p-1.5 scrollbar-none xl:block">
            {Object.keys(tables).map((t) => (
              <li key={t}>
                <button onClick={() => { setTable(t); setOffset(0); setFilterCol(""); setFilterVal(""); }} className={cx("num w-full whitespace-nowrap rounded px-3 py-1.5 text-left text-sm", t === table ? "bg-ink-700 text-paper" : "text-ink-300 hover:bg-ink-800")}>{t}</button>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="min-w-0 space-y-4">
          <Panel
            label={`${table} · ${count} rows`}
            right={
              <div className="flex flex-wrap items-center gap-2">
                <select className="field min-h-8 w-36 text-xs" value={filterCol} onChange={(e) => setFilterCol(e.target.value)}>
                  <option value="">Filter column…</option>
                  {cols.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input className="field min-h-8 w-36 text-xs" placeholder="contains" value={filterVal} onChange={(e) => setFilterVal(e.target.value)} onKeyDown={(e) => e.key === "Enter" && (setOffset(0), load())} />
                <Button className="min-h-8 px-3 text-xs" onClick={() => { setOffset(0); load(); }}>Apply</Button>
                <Button variant="primary" className="min-h-8 px-3 text-xs" onClick={() => setEdit({ row: null, text: JSON.stringify(rows[0] ? Object.fromEntries(cols.map((c) => [c, null])) : {}, null, 2) })}>Insert row</Button>
              </div>
            }
          >
            <div className="max-h-[55vh] overflow-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-ink-850">
                  <tr>
                    <th className="px-2 py-2" />
                    {cols.map((c) => <th key={c} className={cx("num whitespace-nowrap px-2 py-2 text-left font-medium", keys.includes(c) ? "text-amber" : "text-ink-400")}>{c}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={i} className="border-t border-ink-700/50 hover:bg-ink-800/40">
                      <td className="whitespace-nowrap px-2 py-1.5">
                        <button className="mr-2 text-amber hover:underline" onClick={() => setEdit({ row: r, text: JSON.stringify(r, null, 2) })}>Edit</button>
                        <button className="text-ink-500 hover:text-down" onClick={async () => { const reason = await askReason(`Delete row ${JSON.stringify(keyOf(r))} from ${table}`); if (reason) { await run(dbDelete(table, keyOf(r), reason), "Deleted"); load(); } }}>Del</button>
                      </td>
                      {cols.map((c) => (
                        <td key={c} className="num max-w-56 truncate whitespace-nowrap px-2 py-1.5 text-ink-200" title={String(JSON.stringify(r[c]))}>
                          {r[c] === null ? <span className="text-ink-600">null</span> : typeof r[c] === "object" ? JSON.stringify(r[c]) : String(r[c])}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex items-center justify-between border-t border-ink-700/70 px-4 py-2 text-xs text-ink-400">
              <span>{offset + 1}–{Math.min(offset + PAGE, count)} of {count}</span>
              <span className="flex gap-2">
                <Button className="min-h-8 px-3 text-xs" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Prev</Button>
                <Button className="min-h-8 px-3 text-xs" disabled={offset + PAGE >= count} onClick={() => setOffset(offset + PAGE)}>Next</Button>
              </span>
            </div>
          </Panel>

          <Panel label="SQL console" pad>
            <textarea className="field num min-h-32 text-xs" value={sql} onChange={(e) => setSql(e.target.value)} spellCheck={false} />
            <div className="mt-2 flex items-center gap-2">
              <Button
                variant="red"
                onClick={async () => {
                  const readOnly = /^\s*(select|with|table|values|explain)\s/i.test(sql);
                  let reason = "read";
                  if (!readOnly) { const r = await askReason("Run a write query"); if (!r) return; reason = r; }
                  const out = await run(runSql(sql, reason));
                  if (out) setSqlOut(out);
                }}
              >
                Run
              </Button>
              <span className="text-xs text-ink-400">SELECTs return rows. Anything else runs as-is and is logged.</span>
            </div>
            {sqlOut ? (
              <div className="mt-3 max-h-[50vh] overflow-auto rounded border border-ink-700">
                {sqlOut.rows ? (
                  sqlOut.rows.length ? (
                    <table className="w-full text-xs">
                      <thead className="sticky top-0 bg-ink-850">
                        <tr>{Object.keys(sqlOut.rows[0]).map((c) => <th key={c} className="num px-2 py-1.5 text-left font-medium text-ink-400">{c}</th>)}</tr>
                      </thead>
                      <tbody>
                        {sqlOut.rows.map((r, i) => (
                          <tr key={i} className="border-t border-ink-700/50">
                            {Object.keys(sqlOut.rows![0]).map((c) => <td key={c} className="num max-w-64 truncate px-2 py-1">{r[c] === null ? <span className="text-ink-600">null</span> : typeof r[c] === "object" ? JSON.stringify(r[c]) : String(r[c])}</td>)}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : <p className="p-3 text-xs text-ink-400">No rows.</p>
                ) : (
                  <p className="p-3 text-xs text-up">Done. {sqlOut.row_count ?? 0} rows affected.</p>
                )}
              </div>
            ) : null}
          </Panel>
        </div>
      </div>

      {edit ? (
        <Modal open onClose={() => setEdit(null)} title={edit.row ? `Edit ${table} row` : `Insert into ${table}`} wide>
          <p className="mb-2 text-xs text-ink-400">Edit the JSON. Key columns ({keys.join(", ")}) identify the row and are not changed on update. Omit generated columns when inserting.</p>
          <textarea className="field num min-h-80 text-xs" value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} spellCheck={false} />
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
            <Button
              variant="red"
              onClick={async () => {
                let values: Record<string, unknown>;
                try { values = JSON.parse(edit.text); } catch { notify("That isn't valid JSON."); return; }
                const reason = await askReason(edit.row ? `Update ${table} row` : `Insert into ${table}`);
                if (!reason) return;
                if (edit.row) {
                  const changed = Object.fromEntries(Object.entries(values).filter(([k, v]) => !keys.includes(k) && JSON.stringify(v) !== JSON.stringify(edit.row![k])));
                  if (table === "teams") delete changed.name_key;
                  if (!Object.keys(changed).length) { setEdit(null); return; }
                  const ok = await run(dbUpdate(table, keyOf(edit.row), changed, reason), "Row updated");
                  if (ok !== undefined) { setEdit(null); load(); }
                } else {
                  const clean = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== null));
                  const ok = await run(dbInsert(table, clean, reason), "Row inserted");
                  if (ok !== undefined) { setEdit(null); load(); }
                }
              }}
            >
              {edit.row ? "Save changes" : "Insert"}
            </Button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
