"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { checkTeamName, registerTeam, type StudentHit } from "@/actions/public";
import { StudentPicker } from "@/components/StudentPicker";
import { Button, Field, InputSpinner, Notice, Panel, cx } from "@/components/ui";

function Step({ n, title, children, done }: { n: number; title: string; children: React.ReactNode; done?: boolean }) {
  return (
    <Panel className="p-5">
      <div className="mb-4 flex items-center gap-3">
        <span className={cx("display grid size-8 place-items-center rounded-[4px] border text-xl", done ? "border-amber bg-amber text-ink-950" : "border-ink-600 text-ink-300")}>{n}</span>
        <h2 className="text-lg font-semibold">{title}</h2>
      </div>
      {children}
    </Panel>
  );
}

export function PasscodeInput({ value, onChange, placeholder, autoComplete = "new-password" }: { value: string; onChange: (v: string) => void; placeholder?: string; autoComplete?: string }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        className="field pr-16"
        type={show ? "text" : "password"}
        value={value}
        maxLength={20}
        autoComplete={autoComplete}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded px-2 py-1.5 text-xs font-semibold uppercase tracking-wider text-ink-400 hover:text-paper" aria-label={show ? "Hide passcode" : "Show passcode"}>
        {show ? "Hide" : "Show"}
      </button>
    </div>
  );
}

export default function RegisterForm() {
  const router = useRouter();
  const [me, setMe] = useState<StudentHit | null>(null);
  const [mate1, setMate1] = useState<StudentHit | null>(null);
  const [mate2, setMate2] = useState<StudentHit | null>(null);
  const [name, setName] = useState("");
  const [nameState, setNameState] = useState<"idle" | "checking" | "available" | "taken" | "invalid">("idle");
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ name: string; members: StudentHit[] } | null>(null);

  useEffect(() => {
    if (!name.trim()) return setNameState("idle");
    setNameState("checking");
    const t = setTimeout(async () => setNameState(await checkTeamName(name)), 300);
    return () => clearTimeout(t);
  }, [name]);

  const picked = [me, mate1, mate2].filter(Boolean).map((s) => s!.id);
  const passOk = pass.length >= 6 && pass.length <= 20;
  const canSubmit = !!me && nameState === "available" && passOk && pass === pass2;

  if (done) {
    return (
      <Panel className="animate-pop p-6">
        <div className="label text-up">Registered</div>
        <div className="display mt-2 text-5xl">{done.name}</div>
        <ul className="mt-4 space-y-1">
          {done.members.map((m) => (
            <li key={m.id} className="flex justify-between text-sm">
              <span>{m.name}</span>
              <span className="num text-ink-400">{m.roll_no}</span>
            </li>
          ))}
        </ul>
        <div className="mt-5">
          <Notice tone="warn">Share your team name and passcode with your teammates. They log in with both.</Notice>
        </div>
        <Button variant="primary" className="mt-5 w-full" onClick={() => router.push("/join")}>Continue to join a game</Button>
      </Panel>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!canSubmit || !me) return;
        setBusy(true);
        setError(null);
        const res = await registerTeam({ name, passcode: pass, creatorId: me.id, memberIds: [mate1?.id, mate2?.id].filter(Boolean) as string[] });
        setBusy(false);
        if (!res.ok) {
          setError(res.error);
          if (/just joined team/.test(res.error)) {
            // drop whoever got taken so the rest of the form stays filled in
            for (const [s, set] of [[mate1, setMate1], [mate2, setMate2], [me, setMe]] as const)
              if (s && res.error.includes(s.roll_no)) set(null);
          }
          if (/name is taken/.test(res.error)) setNameState("taken");
          return;
        }
        setDone({ name: res.data.name, members: res.data.members });
      }}
    >
      <Step n={1} title="Who are you?" done={!!me}>
        <StudentPicker value={me} onChange={setMe} exclude={picked.filter((id) => id !== me?.id)} autoFocus />
        <p className="mt-2 text-sm text-ink-400">You&apos;ll be listed as the person who registered this team.</p>
      </Step>

      <Step n={2} title="Teammates (optional)" done={!!mate1 || !!mate2}>
        <div className="space-y-2.5">
          <StudentPicker value={mate1} onChange={setMate1} exclude={picked.filter((id) => id !== mate1?.id)} placeholder="Teammate 2" />
          <StudentPicker value={mate2} onChange={setMate2} exclude={picked.filter((id) => id !== mate2?.id)} placeholder="Teammate 3" />
        </div>
        <p className="mt-2 text-sm text-ink-400">Solo or a pair? Leave these empty.</p>
      </Step>

      <Step n={3} title="Channel name" done={nameState === "available"}>
        <Field
          label="Team name"
          error={nameState === "taken" ? "Taken. Try another." : nameState === "invalid" && name.trim().length >= 3 ? "Letters, numbers, spaces, - and _ only (3 to 24)." : null}
          hint={nameState === "available" ? <span className="text-up">Available</span> : nameState === "checking" ? "Checking availability…" : "3 to 24 characters"}
        >
          <div className="relative">
            <input className="field pr-10" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="e.g. Prime Time" autoComplete="off" />
            <InputSpinner show={nameState === "checking"} label="Checking name" />
            {nameState === "available" || nameState === "taken" ? (
              <span className={cx("pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold animate-pop", nameState === "available" ? "text-up" : "text-down")} aria-hidden>
                {nameState === "available" ? "✓" : "✕"}
              </span>
            ) : null}
          </div>
        </Field>
      </Step>

      <Step n={4} title="Team passcode" done={passOk && pass === pass2}>
        <div className="space-y-3">
          <Field label="Passcode" hint="6 to 20 characters. Your whole team uses it.">
            <PasscodeInput value={pass} onChange={setPass} />
          </Field>
          <Field label="Type it again" error={pass2 && pass !== pass2 ? "Doesn't match." : null}>
            <PasscodeInput value={pass2} onChange={setPass2} />
          </Field>
        </div>
      </Step>

      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button type="submit" variant="primary" className="h-14 w-full text-base" disabled={!canSubmit} loading={busy}>
        Register team
      </Button>
    </form>
  );
}
