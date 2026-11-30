"use client";

import { useAutoReload } from "@/components/useLive";
import { confirmBox, promptBox } from "@/components/dialogs";
import { useEffect, useState } from "react";
import {
  addMember, addTeamToGame, createTeamManually, deleteTeam, exportCsv, listTeams, removeMember, removeTeamFromGame,
  createLoginLink, renameTeam, setTeamActive, unlockTeam,
} from "@/actions/admin";
import type { StudentHit } from "@/actions/public";
import { askReason, Modal, PageHead, StatusPill, useAdmin } from "@/components/admin/kit";
import { StudentPicker } from "@/components/StudentPicker";
import { Button, Empty, Field, Notice, Panel, cx } from "@/components/ui";
import { useOrigin } from "@/components/useOrigin";

type Team = NonNullable<Awaited<ReturnType<typeof listTeams>> extends infer R ? (R extends { ok: true; data: infer D } ? D : never) : never>[number];

export default function TeamsAdmin() {
  const { game, run } = useAdmin();
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [adding, setAdding] = useState<Team | null>(null);
  const [link, setLink] = useState<{ team: string; code: string } | null>(null);

  const load = async () => {
    const d = await run(listTeams());
    if (d) setTeams(d);
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useAutoReload(game?.id, load);

  const list = (teams ?? []).filter((t) => !q || t.name.toLowerCase().includes(q.toLowerCase()) || t.team_members.some((m) => m.students.name.toLowerCase().includes(q.toLowerCase()) || m.students.roll_no.toLowerCase().includes(q.toLowerCase())));
  const inGame = (t: Team) => !!game && t.game_teams.some((g) => g.game_id === game.id);

  return (
    <div>
      <PageHead
        title="Teams"
        sub={`${teams?.length ?? 0} registered. Every change is logged.`}
        right={
          <>
            <input className="field min-h-11 w-full sm:w-64" placeholder="Search team, name or roll" value={q} onChange={(e) => setQ(e.target.value)} />
            {game ? (
              <Button onClick={async () => {
                const csv = await run(exportCsv(game.id));
                if (!csv) return;
                const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
                const a = Object.assign(document.createElement("a"), { href: url, download: `${game.name}-results.csv` });
                a.click();
                URL.revokeObjectURL(url);
              }}>Export CSV</Button>
            ) : null}
            <Button variant="primary" onClick={() => setCreating(true)}>Create team</Button>
          </>
        }
      />

      {teams && !teams.length ? <Empty title="No teams yet">Teams register at /register, or create one here.</Empty> : null}

      <div className="grid gap-3 lg:grid-cols-2">
        {list.map((t) => (
          <Panel key={t.id} className={cx("p-4", !t.is_active && "opacity-60")}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="display text-3xl">{t.name}</h2>
                <div className="mt-1 flex flex-wrap gap-2 text-xs">
                  {!t.is_active ? <span className="label text-down">deactivated</span> : null}
                  {t.locked_until && new Date(t.locked_until) > new Date() ? <span className="label text-onair">login locked</span> : null}
                  {t.game_teams.map((g) => (
                    <span key={g.game_id} className="flex items-center gap-1 text-ink-400">{g.games.name} <StatusPill status={g.games.status} /></span>
                  ))}
                </div>
              </div>
              {game ? (
                inGame(t) ? (
                  <Button variant="ghost" className="min-h-9 text-xs" onClick={async () => { const r = await askReason(`Remove ${t.name} from ${game.name}? Their plans, results and cash in this game are deleted.`); if (r) { await run(removeTeamFromGame(game.id, t.id, r), "Removed from game"); load(); } }}>Remove from game</Button>
                ) : (
                  <Button className="min-h-9 text-xs" onClick={async () => { await run(addTeamToGame(game.id, t.id, "Added by admin"), `Added to ${game.name}`); load(); }}>Add to {game.name}</Button>
                )
              ) : null}
            </div>

            <ul className="mt-3 divide-y divide-ink-700/50 rounded-md border border-ink-700/60">
              {t.team_members.map((m) => (
                <li key={m.students.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
                  <span>
                    {m.students.name} {m.is_creator ? <span className="label ml-1 text-amber">creator</span> : null}
                    <span className="num ml-2 text-xs text-ink-400">{m.students.roll_no} · {m.students.batch}</span>
                  </span>
                  <button className="text-xs text-ink-400 hover:text-down" onClick={async () => { const r = await askReason(`Remove ${m.students.name} from ${t.name}`); if (r) { await run(removeMember(t.id, m.students.id, r), "Member removed"); load(); } }}>Remove</button>
                </li>
              ))}
              {t.team_members.length < 2 ? (
                <li className="px-3 py-2">
                  <button className="text-sm text-amber hover:underline" onClick={() => setAdding(t)}>+ Add member</button>
                </li>
              ) : null}
            </ul>

            <div className="mt-3 flex flex-wrap gap-1.5">
              <Button variant="ghost" className="min-h-8 px-2.5 text-xs" onClick={async () => { const n = await promptBox("New team name", t.name); if (n && n !== t.name) { await run(renameTeam(t.id, n, "Admin rename"), "Renamed"); load(); } }}>Rename</Button>
              <Button variant="ghost" className="min-h-8 px-2.5 text-xs" onClick={async () => { if (!await confirmBox(`Create a login link for ${t.name}? It signs a laptop in as this team. Any earlier link stops working.`)) return; const l = await run(createLoginLink(t.id)); if (l) setLink(l); }}>Login link</Button>
              {t.locked_until ? <Button variant="ghost" className="min-h-8 px-2.5 text-xs" onClick={async () => { await run(unlockTeam(t.id), "Unlocked"); load(); }}>Unlock login</Button> : null}
              <Button variant="ghost" className="min-h-8 px-2.5 text-xs" onClick={async () => { const r = await askReason(t.is_active ? "Deactivate (airs Reruns, stays on the board)" : "Re-activate"); if (r) { await run(setTeamActive(t.id, !t.is_active, r), t.is_active ? "Deactivated" : "Activated"); load(); } }}>{t.is_active ? "Deactivate" : "Activate"}</Button>
              <Button variant="ghost" className="min-h-8 px-2.5 text-xs text-down" onClick={async () => { const r = await askReason(`DELETE team ${t.name} everywhere, including its game history`); if (r) { await run(deleteTeam(t.id, r), "Team deleted"); load(); } }}>Delete</Button>
            </div>
          </Panel>
        ))}
      </div>

      {link ? <LoginLinkModal link={link} onClose={() => setLink(null)} /> : null}
      {adding ? <AddMemberModal team={adding} onClose={() => setAdding(null)} onDone={() => { setAdding(null); load(); }} /> : null}
      {creating ? <CreateTeamModal onClose={() => setCreating(false)} onDone={() => { setCreating(false); load(); }} /> : null}
    </div>
  );
}

function AddMemberModal({ team, onClose, onDone }: { team: Team; onClose: () => void; onDone: () => void }) {
  const { run } = useAdmin();
  const [s, setS] = useState<StudentHit | null>(null);
  return (
    <Modal open onClose={onClose} title={`Add to ${team.name}`}>
      <StudentPicker value={s} onChange={setS} autoFocus />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={!s} onClick={async () => { const ok = await run(addMember(team.id, s!.id, "Admin add"), "Member added"); if (ok !== undefined) onDone(); }}>Add</Button>
      </div>
    </Modal>
  );
}

function LoginLinkModal({ link, onClose }: { link: { team: string; code: string }; onClose: () => void }) {
  const origin = useOrigin();
  const url = `${origin}/resume?team=${encodeURIComponent(link.team)}&code=${encodeURIComponent(link.code)}`;
  const [copied, setCopied] = useState(false);
  return (
    <Modal open onClose={onClose} title={`Login link · ${link.team}`}>
      <p className="text-sm text-ink-300">Open this on the team&apos;s laptop. It signs that browser in as {link.team} and takes them to their channel.</p>
      <input readOnly className="field num mt-3 text-xs" value={url} onFocus={(e) => e.target.select()} />
      <div className="mt-3">
        <Notice tone="warn">Anyone with this link can play as this team. Share it only with them. Creating a new link cancels this one.</Notice>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Close</Button>
        <Button variant="primary" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); }}>{copied ? "Copied ✓" : "Copy link"}</Button>
      </div>
    </Modal>
  );
}

function CreateTeamModal({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { run } = useAdmin();
  const [name, setName] = useState("");
  const [a, setA] = useState<StudentHit | null>(null);
  const [b, setB] = useState<StudentHit | null>(null);
  const ids = [a, b].filter(Boolean).map((x) => x!.id);
  return (
    <Modal open onClose={onClose} title="Create team">
      <div className="space-y-3">
        <Field label="Team name"><input className="field" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Team leader"><StudentPicker value={a} onChange={setA} exclude={ids.filter((i) => i !== a?.id)} /></Field>
        <Field label="Teammate (optional)"><StudentPicker value={b} onChange={setB} exclude={ids.filter((i) => i !== b?.id)} /></Field>
        <p className="text-xs text-ink-400">Works even when registration is closed. Afterwards, use Login link to sign the team&apos;s laptop in.</p>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={!a || !name.trim()} onClick={async () => { const ok = await run(createTeamManually({ name, creatorId: a!.id, memberIds: b ? [b.id] : [] }), "Team created"); if (ok) onDone(); }}>Create</Button>
      </div>
    </Modal>
  );
}
