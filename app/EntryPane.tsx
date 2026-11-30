"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { resumeAsLeader } from "@/actions/public";
import { Button, Field, Notice, cx } from "@/components/ui";

/** Landing right pane: "Register" (default) or "Resume as team leader". */
export function EntryPane({ register }: { register: ReactNode }) {
  const [tab, setTab] = useState<"register" | "resume">("register");
  return (
    <div className="w-full max-w-md">
      <div className="mb-6 grid grid-cols-2 rounded-md border border-ink-700 bg-ink-900 p-1 text-sm">
        {([["register", "New team"], ["resume", "Already registered"]] as const).map(([k, l]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={cx("rounded px-3 py-2 font-semibold transition-colors", tab === k ? "bg-paper text-ink-950" : "text-ink-300 hover:text-paper")}
          >
            {l}
          </button>
        ))}
      </div>
      {tab === "register" ? register : <ResumeForm />}
    </div>
  );
}

function ResumeForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [roll, setRoll] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const res = await resumeAsLeader(name, roll);
    if (!res.ok) {
      setErr(res.error);
      setBusy(false);
      return;
    }
    router.push(res.data.next);
    router.refresh();
  };

  return (
    <div className="animate-rise">
      <div className="label text-amber">Team leader</div>
      <h2 className="display mt-1 text-5xl">Resume your team</h2>
      <p className="mt-2 text-sm text-ink-400">
        New laptop, or the browser was cleared? Sign back in here. If your team is already in a game, you go straight back to it. No game code needed.
      </p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <Field label="Team name">
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} autoComplete="organization" placeholder="Your team's name" required />
        </Field>
        <Field label="Team leader's roll number" hint="The roll number of the person who registered the team.">
          <input className="field uppercase" value={roll} onChange={(e) => setRoll(e.target.value)} autoComplete="off" placeholder="e.g. 2024IPM001" required />
        </Field>
        {err ? <Notice tone="error">{err}</Notice> : null}
        <Button variant="primary" type="submit" className="h-12 w-full text-base" loading={busy} disabled={!name.trim() || !roll.trim()}>
          Continue as team leader →
        </Button>
      </form>
    </div>
  );
}
