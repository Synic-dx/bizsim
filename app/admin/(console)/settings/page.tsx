"use client";

import { confirmBox, notify } from "@/components/dialogs";
import { useEffect, useState } from "react";
import { getAppSettings, resetEverything, saveDefaultRules, saveGameRules } from "@/actions/admin";
import { askReason, PageHead, useAdmin } from "@/components/admin/kit";
import { Button, Field, Notice, Panel } from "@/components/ui";
import { SLOT_CODES, SLOT_LABEL, type Rules } from "@/lib/constants";
import { rulesOf } from "@/lib/rules-client";

function RulesForm({ value, onChange }: { value: Rules; onChange: (r: Rules) => void }) {
  const num = (k: keyof Omit<Rules, "slot_config">, label: string, hint?: string) => (
    <Field label={label} hint={hint}>
      <input className="field num" type="number" value={value[k]} onChange={(e) => onChange({ ...value, [k]: Number(e.target.value) })} />
    </Field>
  );
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {num("start_cash", "Start cash ₹Cr")}
        {num("marketing_cap", "Mkt cap / slot")}
        {num("attack_cost", "Attack cost")}
        {num("min_real_shows", "Min real shows")}
        {num("decide_seconds", "Timer (sec)", `${Math.round(value.decide_seconds / 60 * 10) / 10} min`)}
      </div>
      <table className="w-full text-sm">
        <thead>
          <tr className="label">
            <th className="py-2 text-left font-medium">Slot</th>
            <th className="py-2 text-left font-medium">Viewers</th>
            <th className="py-2 text-left font-medium">Show cost</th>
          </tr>
        </thead>
        <tbody>
          {SLOT_CODES.map((s) => (
            <tr key={s} className="border-t border-ink-700/50">
              <td className="display py-2 text-xl">{SLOT_LABEL[s]}</td>
              {(["viewers", "cost"] as const).map((k) => (
                <td key={k} className="py-2 pr-3">
                  <input
                    className="field num min-h-10"
                    type="number"
                    value={value.slot_config[s][k]}
                    onChange={(e) => onChange({ ...value, slot_config: { ...value.slot_config, [s]: { ...value.slot_config[s], [k]: Number(e.target.value) } } })}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function SettingsPage() {
  const { game, run, reload } = useAdmin();
  const [gameRules, setGameRules] = useState<Rules | null>(game ? rulesOf(game) : null);
  const [defaults, setDefaults] = useState<Rules | null>(null);
  useEffect(() => setGameRules(game ? rulesOf(game) : null), [game]);
  useEffect(() => { run(getAppSettings()).then((s) => s && setDefaults(s.default_rules)); }, [run]);
  const locked = game?.status === "running" || game?.status === "finished";

  return (
    <div>
      <PageHead title="Settings" sub="Game rules are normally locked once Round 1 starts. Admins can still change them, with a reason." />
      <div className="grid gap-4 xl:grid-cols-2">
        {game && gameRules ? (
          <Panel label={`This game · ${game.name}`} pad>
            {locked ? <div className="mb-4"><Notice tone="warn">The game has started. Changing rules mid-game affects validation and future scoring (re-score rounds if needed). A reason is required.</Notice></div> : null}
            <RulesForm value={gameRules} onChange={setGameRules} />
            <div className="mt-4 flex gap-2">
              <Button
                variant="primary"
                onClick={async () => {
                  let reason: string | undefined;
                  if (locked) { const r = await askReason("Change rules of a running game"); if (!r) return; reason = r; }
                  await run(saveGameRules(game.id, gameRules, reason), "Game rules saved");
                  reload();
                }}
              >
                Save game rules
              </Button>
              <Button variant="ghost" onClick={() => defaults && setGameRules(defaults)}>Reset to defaults</Button>
            </div>
          </Panel>
        ) : null}
        {defaults ? (
          <Panel label="Default rules (copied into each new game)" pad>
            <RulesForm value={defaults} onChange={setDefaults} />
            <Button className="mt-4" variant="primary" onClick={() => run(saveDefaultRules(defaults), "Defaults saved")}>Save defaults</Button>
          </Panel>
        ) : null}
      </div>
      <Panel label="Environment" className="mt-4 text-sm text-ink-300" pad>
        The admin password is the <code className="num text-amber">ADMIN_PASSWORD</code> server environment variable. Change it in Vercel → Settings → Environment Variables, then redeploy.
        The big screen key is per game; regenerate it on the Games page.
      </Panel>
      <DangerZone />
    </div>
  );
}

function DangerZone() {
  const { run, reload } = useAdmin();
  const [confirmText, setConfirmText] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <section className="panel mt-4 border-down/40">
      <header className="flex min-h-11 items-center border-b border-down/30 px-4 py-2">
        <div className="label text-down">Danger zone</div>
      </header>
      <div className="grid gap-4 p-4 lg:grid-cols-[1fr_22rem]">
        <div className="text-sm text-ink-300">
          <div className="text-base font-semibold text-paper">Reset everything</div>
          <p className="mt-1">
            Deletes <b className="text-paper">every game</b> (rounds, ratings, plans, results, cash), <b className="text-paper">every team</b>, and the audit log. The
            student list, registration switch and default rules stay. Registered laptops are signed out of their teams. This cannot be undone.
          </p>
        </div>
        <div className="space-y-2">
          <input className="field" placeholder="Type RESET" value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />
          <input className="field" placeholder="Reason (logged)" value={reason} onChange={(e) => setReason(e.target.value)} />
          <Button
            variant="red"
            className="w-full"
            loading={busy}
            disabled={confirmText.trim().toUpperCase() !== "RESET" || reason.trim().length < 3}
            onClick={async () => {
              if (!await confirmBox({ title: "Delete every game and every team?", body: "This cannot be undone.", ok: "Delete everything", tone: "danger" })) return;
              setBusy(true);
              const res = await run(resetEverything(confirmText, reason));
              setBusy(false);
              if (res) {
                notify(`Done. Deleted ${res.games} game(s) and ${res.teams} team(s).`);
                setConfirmText("");
                setReason("");
                reload();
              }
            }}
          >
            Reset everything
          </Button>
        </div>
      </div>
    </section>
  );
}
