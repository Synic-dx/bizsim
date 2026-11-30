"use client";

import { confirmBox, promptBox } from "@/components/dialogs";
import { useOrigin } from "@/components/useOrigin";
import { useState } from "react";
import { createGame, deleteGame, regenerateCode, regenerateScreenKey, renameGame, resetGame, selectGame, setGameStatus } from "@/actions/admin";
import { askReason, PageHead, StatusPill, useAdmin } from "@/components/admin/kit";
import { Button, Empty, Field, Panel, cx } from "@/components/ui";

export default function GamesPage() {
  const { games, run, reload } = useAdmin();
  const [name, setName] = useState("");
  const origin = useOrigin();

  const act = async (p: ReturnType<typeof setGameStatus>, ok: string) => {
    await run(p, ok);
    reload();
  };

  return (
    <div>
      <PageHead title="Games" sub="Only one game can be open or running at a time. Each game has its own code, ratings, cash and results." />

      <Panel label="Create a game" className="mb-6" pad>
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const g = await run(createGame(name), "Game created");
            if (g) { setName(""); reload(); }
          }}
        >
          <div className="min-w-0 flex-1 basis-56">
            <Field label="Name"><input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Final Round, ARB 2026" /></Field>
          </div>
          <Button type="submit" variant="primary" disabled={!name.trim()}>Create game</Button>
        </form>
        <p className="mt-2 text-xs text-ink-400">Rules are copied from the default rules (Settings). Add ratings on Game data.</p>
      </Panel>

      {!games.length ? <Empty title="No games yet">Create one above. Try a dry run first.</Empty> : null}
      <div className="space-y-3">
        {games.map((g) => (
          <Panel key={g.id} className={cx("p-4", g.selected && "ring-1 ring-amber/50")}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-3">
                  <h2 className="display text-3xl">{g.name}</h2>
                  <StatusPill status={g.status} />
                  {g.selected ? <span className="label text-amber">selected</span> : null}
                </div>
                <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-ink-300">
                  <span>Code <b className="num tracking-[0.25em] text-amber">{g.code}</b></span>
                  <span>{g.teams} teams</span>
                  <span>Created {new Date(g.created_at).toLocaleString()}</span>
                </div>
                <div className="mt-1 break-all text-xs text-ink-400">
                  Big screen:{" "}
                  <a className="text-amber underline" target="_blank" href={`/screen/${g.code}?key=${g.screen_key}`}>{origin}/screen/{g.code}?key={g.screen_key}</a>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {!g.selected ? <Button onClick={async () => { await run(selectGame(g.id)); reload(); }}>Select</Button> : null}
                {g.status === "draft" ? <Button variant="primary" onClick={() => act(setGameStatus(g.id, "open"), "Open for joining")}>Open for joining</Button> : null}
                {g.status === "open" ? <Button onClick={() => act(setGameStatus(g.id, "draft"), "Closed (back to draft)")}>Close</Button> : null}
                {g.status === "open" || g.status === "running" ? (
                  <Button variant="red" onClick={async () => { const r = await askReason(`Finish '${g.name}'? Results are frozen.`); if (r) act(setGameStatus(g.id, "finished", r), "Game finished"); }}>Finish</Button>
                ) : null}
                {g.status === "finished" ? (
                  <Button onClick={async () => { const r = await askReason("Re-open this finished game as running"); if (r) act(setGameStatus(g.id, "running", r), "Re-opened"); }}>Re-open</Button>
                ) : null}
              </div>
            </div>
            <details className="mt-3 border-t border-ink-700/60 pt-3">
              <summary className="label cursor-pointer select-none hover:text-ink-200">More actions</summary>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button onClick={async () => { const n = await promptBox("New name", g.name); if (n) { await run(renameGame(g.id, n), "Renamed"); reload(); } }}>Rename</Button>
                <Button onClick={async () => { if (await confirmBox("Generate a new game code? The old one stops working.")) { await run(regenerateCode(g.id), "New code"); reload(); } }}>New game code</Button>
                <Button onClick={async () => { if (await confirmBox("New big screen key? The old screen link stops working.")) { await run(regenerateScreenKey(g.id), "New screen key"); reload(); } }}>New screen key</Button>
                <Button onClick={async () => { const r = await askReason("RESET this game: deletes all plans, results and cash changes (teams stay joined)"); if (r) { await run(resetGame(g.id, r), "Game reset"); reload(); } }}>Reset game</Button>
                <Button variant="red" onClick={async () => { const r = await askReason(`DELETE '${g.name}' and everything in it. This cannot be undone.`); if (r) { await run(deleteGame(g.id, r), "Deleted"); reload(); } }}>Delete game</Button>
              </div>
            </details>
          </Panel>
        ))}
      </div>
    </div>
  );
}
