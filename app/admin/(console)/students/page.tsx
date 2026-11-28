"use client";

import { useEffect, useState } from "react";
import { deleteStudent, findDuplicateStudents, importStudentsCsv, listStudents, upsertStudent } from "@/actions/admin";
import { askReason, Modal, PageHead, useAdmin } from "@/components/admin/kit";
import { Button, Field, Notice, Panel } from "@/components/ui";

type Data = NonNullable<Awaited<ReturnType<typeof listStudents>> extends infer R ? (R extends { ok: true; data: infer D } ? D : never) : never>;
type Student = Data["rows"][number];

export default function StudentsAdmin() {
  const { run } = useAdmin();
  const [q, setQ] = useState("");
  const [batch, setBatch] = useState<number | "">("");
  const [data, setData] = useState<Data | null>(null);
  const [edit, setEdit] = useState<Partial<Student> | null>(null);
  const [importing, setImporting] = useState(false);
  const [dupes, setDupes] = useState<{ id: string; roll_no: string; name: string; batch: number }[][] | null>(null);

  const load = async () => {
    const d = await run(listStudents(q, batch || undefined));
    if (d) setData(d);
  };
  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [q, batch]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div>
      <PageHead
        title="Students"
        sub={`${data?.total ?? 0} students in the database.`}
        right={
          <>
            <Button onClick={async () => { const d = await run(findDuplicateStudents()); if (d) setDupes(d); }}>Check for duplicates</Button>
            <Button onClick={() => setImporting(true)}>Import CSV</Button>
            <Button variant="primary" onClick={() => setEdit({ roll_no: "", name: "", batch: 2025 })}>Add student</Button>
          </>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        {Object.entries(data?.perBatch ?? {}).map(([b, c]) => (
          <div key={b} className="panel p-4">
            <div className="label">Batch {b}</div>
            <div className="display mt-1 text-4xl">{c.total}</div>
            <div className="text-sm text-ink-400">{c.registered} in a team</div>
          </div>
        ))}
      </div>

      {dupes ? (
        <div className="mb-4">
          {dupes.length ? (
            <Notice tone="warn">
              {dupes.length} name{dupes.length > 1 ? "s" : ""} appear more than once:{" "}
              {dupes.map((g) => `${g[0].name} (${g.map((x) => x.roll_no).join(", ")})`).join("; ")}. Roll numbers tell them apart. Remove any real duplicates.
            </Notice>
          ) : (
            <Notice tone="ok">No duplicate names found.</Notice>
          )}
        </div>
      ) : null}

      <Panel>
        <div className="flex flex-wrap gap-3 border-b border-ink-700/70 p-3">
          <input className="field min-h-10 min-w-0 flex-1 sm:max-w-sm" placeholder="Search name, roll number or email" value={q} onChange={(e) => setQ(e.target.value)} />
          <select className="field min-h-10 w-40" value={batch} onChange={(e) => setBatch(e.target.value ? Number(e.target.value) : "")}>
            <option value="">All batches</option>
            {[2024, 2025, 2026].map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </div>
        <div className="max-h-[65vh] overflow-auto">
          <table className="w-full min-w-[48rem] text-sm">
            <thead className="sticky top-0 bg-ink-850">
              <tr className="label">
                <th className="px-4 py-2 text-left font-medium">Roll no</th>
                <th className="px-4 py-2 text-left font-medium">Name</th>
                <th className="px-4 py-2 text-left font-medium">Email</th>
                <th className="px-4 py-2 text-left font-medium">Batch</th>
                <th className="px-4 py-2 text-left font-medium">Team</th>
                <th className="px-4 py-2" />
              </tr>
            </thead>
            <tbody>
              {data?.rows.map((s) => (
                <tr key={s.id} className="border-t border-ink-700/50 hover:bg-ink-800/50">
                  <td className="num px-4 py-2">{s.roll_no}</td>
                  <td className="px-4 py-2">{s.name}</td>
                  <td className="px-4 py-2 text-xs text-ink-300">{s.email ?? <span className="text-ink-600">—</span>}</td>
                  <td className="num px-4 py-2 text-ink-300">{s.batch}</td>
                  <td className="px-4 py-2 text-ink-300">{s.team ?? <span className="text-ink-600">—</span>}</td>
                  <td className="px-4 py-2 text-right">
                    <button className="mr-3 text-xs text-amber hover:underline" onClick={() => setEdit(s)}>Edit</button>
                    <button className="text-xs text-ink-400 hover:text-down" onClick={async () => { const r = askReason(`Delete ${s.name} (${s.roll_no})? They are removed from their team too.`); if (r) { await run(deleteStudent(s.id, r), "Deleted"); load(); } }}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && data.rows.length >= 500 ? <p className="p-3 text-xs text-ink-400">Showing the first 500. Search to narrow down.</p> : null}
        </div>
      </Panel>

      {edit ? (
        <Modal open onClose={() => setEdit(null)} title={edit.id ? "Edit student" : "Add student"}>
          <div className="space-y-3">
            <Field label="Roll number"><input className="field" value={edit.roll_no ?? ""} onChange={(e) => setEdit({ ...edit, roll_no: e.target.value })} /></Field>
            <Field label="Name"><input className="field" value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
            <Field label="Email"><input className="field" type="email" value={edit.email ?? ""} onChange={(e) => setEdit({ ...edit, email: e.target.value })} /></Field>
            <Field label="Batch"><input className="field" type="number" value={edit.batch ?? 2025} onChange={(e) => setEdit({ ...edit, batch: Number(e.target.value) })} /></Field>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button>
            <Button variant="primary" onClick={async () => { const ok = await run(upsertStudent({ id: edit.id, roll_no: edit.roll_no ?? "", name: edit.name ?? "", email: edit.email ?? null, batch: edit.batch ?? 2025 }), "Saved"); if (ok !== undefined) { setEdit(null); load(); } }}>Save</Button>
          </div>
        </Modal>
      ) : null}

      {importing ? <ImportModal onClose={() => setImporting(false)} onDone={() => { setImporting(false); load(); }} /> : null}
    </div>
  );
}

function ImportModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { run, toast } = useAdmin();
  const [csv, setCsv] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  return (
    <Modal open onClose={onClose} title="Import students" wide>
      <p className="text-sm text-ink-300">
        Paste CSV with columns <code className="num text-amber">roll_no,name,batch,email</code> (email optional, header row fine). Existing roll numbers are updated. You can also use
        Supabase&apos;s Table Editor → Import data from CSV on the <code className="num">students</code> table.
      </p>
      <textarea className="field num mt-3 min-h-64 text-xs" value={csv} onChange={(e) => setCsv(e.target.value)} placeholder={"roll_no,name,batch,email\n2025IPM001,Aarav Mehta,2025,i25aaravm@iimidr.ac.in"} />
      <input
        type="file"
        accept=".csv,text/csv"
        className="mt-2 text-sm text-ink-400"
        onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); }}
      />
      {errors.length ? <div className="mt-3"><Notice tone="warn">Skipped {errors.length} bad lines: {errors.slice(0, 5).join(" · ")}{errors.length > 5 ? " …" : ""}</Notice></div> : null}
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Close</Button>
        <Button
          variant="primary"
          disabled={!csv.trim()}
          onClick={async () => {
            const res = await run(importStudentsCsv(csv));
            if (!res) return;
            toast(`Imported ${res.imported} students`);
            setErrors(res.errors);
            if (!res.errors.length) onDone();
          }}
        >
          Import
        </Button>
      </div>
    </Modal>
  );
}
