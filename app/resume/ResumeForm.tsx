"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { resumeAsLeader } from "@/actions/public";
import { Button, Field, Notice } from "@/components/ui";

/** Resume as team leader (team name + leader's roll number). Only on the unlisted /resume page. */
export function ResumeForm() {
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
      <h2 className="display text-4xl xl:text-5xl">Resume your team</h2>
      <p className="mt-1.5 text-sm text-ink-400">
        For team leaders who were sent here by an organiser. If your team is already in a game, you go straight back to it. No game code needed.
      </p>
      <form onSubmit={submit} className="mt-5 space-y-4">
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
