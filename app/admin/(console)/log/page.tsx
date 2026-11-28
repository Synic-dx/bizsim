"use client";

import { Fragment, useEffect, useState } from "react";
import { getAuditLog } from "@/actions/admin";
import { Json, PageHead, useAdmin } from "@/components/admin/kit";
import { Button, Panel } from "@/components/ui";

type Row = NonNullable<Awaited<ReturnType<typeof getAuditLog>> extends infer R ? (R extends { ok: true; data: infer D } ? D : never) : never>[number];

export default function LogPage() {
  const { game, run } = useAdmin();
  const [rows, setRows] = useState<Row[]>([]);
  const [all, setAll] = useState(false);
  const [q, setQ] = useState("");
  const [open, setOpen] = useState<number | null>(null);
  const load = async () => {
    const d = await run(getAuditLog(all ? null : game?.id, 500));
    if (d) setRows(d);
  };
  useEffect(() => { load(); }, [all, game?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const list = rows.filter((r) => !q || JSON.stringify(r).toLowerCase().includes(q.toLowerCase()));
  return (
    <div>
      <PageHead
        title="Audit log"
        sub="Every admin action: time, action, before and after values, and the reason."
        right={
          <>
            <input className="field min-h-11 w-full sm:w-64" placeholder="Filter" value={q} onChange={(e) => setQ(e.target.value)} />
            <label className="flex items-center gap-2 text-sm text-ink-300"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} /> All games</label>
            <Button onClick={load}>Refresh</Button>
          </>
        }
      />
      <Panel>
        <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-sm">
          <thead>
            <tr className="label border-b border-ink-700/70">
              <th className="px-4 py-2 text-left font-medium">Time</th>
              <th className="px-2 py-2 text-left font-medium">Action</th>
              <th className="px-2 py-2 text-left font-medium">Target</th>
              <th className="px-2 py-2 text-left font-medium">Reason</th>
              <th className="px-4 py-2" />
            </tr>
          </thead>
          <tbody>
            {list.map((r) => (
              <Fragment key={r.id}>
                <tr className="border-b border-ink-700/50 hover:bg-ink-800/40">
                  <td className="num px-4 py-2 text-xs text-ink-400">{new Date(r.created_at).toLocaleString()}</td>
                  <td className="px-2 py-2"><span className="num text-amber">{r.action}</span></td>
                  <td className="max-w-72 truncate px-2 py-2 text-ink-300">{r.target}</td>
                  <td className="px-2 py-2">{r.reason ?? <span className="text-ink-600">—</span>}</td>
                  <td className="px-4 py-2 text-right">
                    {r.before || r.after ? <button className="text-xs text-ink-400 hover:text-paper" onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? "Hide" : "Details"}</button> : null}
                  </td>
                </tr>
                {open === r.id ? (
                  <tr className="border-b border-ink-700/50 bg-ink-900">
                    <td colSpan={5} className="grid gap-3 px-4 py-3 md:grid-cols-2">
                      <div><div className="label mb-1">Before</div><Json value={r.before} /></div>
                      <div><div className="label mb-1">After</div><Json value={r.after} /></div>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            ))}
          </tbody>
        </table>
        </div>
      </Panel>
    </div>
  );
}
