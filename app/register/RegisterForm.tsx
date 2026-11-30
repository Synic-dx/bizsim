"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { checkTeamName, registerTeam, type StudentHit } from "@/actions/public";
import { StudentPicker } from "@/components/StudentPicker";
import { Button, InputSpinner, Notice, cx } from "@/components/ui";

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2.5">
        <span className={cx("display grid size-7 place-items-center rounded-[4px] border text-lg", done ? "border-amber bg-amber text-ink-950" : "border-ink-600 text-ink-300")}>{n}</span>
        <h3 className="font-semibold">{title}</h3>
      </div>
      {children}
    </div>
  );
}

/**
 * Team-leader registration. The team plays from this browser: registering signs it in
 * (for 30 days), so there is no login or passcode to remember.
 */
export default function RegisterForm() {
  const router = useRouter();
  const [me, setMe] = useState<StudentHit | null>(null);
  const [mate, setMate] = useState<StudentHit | null>(null);
  const [name, setName] = useState("");
  const [nameState, setNameState] = useState<"idle" | "checking" | "available" | "taken" | "invalid">("idle");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!name.trim()) return setNameState("idle");
    setNameState("checking");
    const t = setTimeout(async () => setNameState(await checkTeamName(name)), 300);
    return () => clearTimeout(t);
  }, [name]);

  const picked = [me, mate].filter(Boolean).map((s) => s!.id);
  const canSubmit = !!me && nameState === "available";

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!canSubmit || !me) return;
        setBusy(true);
        setError(null);
        const res = await registerTeam({ name, creatorId: me.id, memberIds: mate ? [mate.id] : [] });
        setBusy(false);
        if (!res.ok) {
          setError(res.error);
          if (/already part of/.test(res.error)) {
            for (const [s, set] of [[mate, setMate], [me, setMe]] as const) if (s && res.error.includes(s.roll_no)) set(null);
          }
          if (/name is taken/.test(res.error)) setNameState("taken");
          return;
        }
        router.push("/play");
      }}
    >
      <Step n={1} title="You (team leader)" done={!!me}>
        <StudentPicker value={me} onChange={setMe} exclude={picked.filter((id) => id !== me?.id)} placeholder="Search your name or roll number" />
      </Step>

      <Step n={2} title="Teammate (optional)" done={!!mate}>
        <StudentPicker value={mate} onChange={setMate} exclude={picked.filter((id) => id !== mate?.id)} placeholder="Search your teammate, or leave empty" />
        <p className="mt-1.5 text-xs text-ink-400">Teams are 1 or 2 players. Your teammate doesn&apos;t register.</p>
      </Step>

      <Step n={3} title="Team (channel) name" done={nameState === "available"}>
        <div>
          <div className="relative">
            <input className="field pr-10" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="e.g. Prime Time" autoComplete="off" />
            <InputSpinner show={nameState === "checking"} label="Checking name" />
            {nameState === "available" || nameState === "taken" ? (
              <span className={cx("pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm font-bold animate-pop", nameState === "available" ? "text-up" : "text-down")} aria-hidden>
                {nameState === "available" ? "✓" : "✕"}
              </span>
            ) : null}
          </div>
          <p className={cx("mt-1.5 text-xs", nameState === "taken" || (nameState === "invalid" && name.trim().length >= 3) ? "text-down" : nameState === "available" ? "text-up" : "text-ink-400")}>
            {nameState === "taken" ? "Taken. Try another." : nameState === "invalid" && name.trim().length >= 3 ? "Letters, numbers, spaces, - and _ only (3 to 24)." : nameState === "available" ? "Available" : nameState === "checking" ? "Checking availability…" : "3 to 24 characters"}
          </p>
        </div>
      </Step>

      {error ? <Notice tone="error">{error}</Notice> : null}
      <div>
        <Button type="submit" variant="primary" className="h-12 w-full text-base" disabled={!canSubmit} loading={busy}>
          Register &amp; play on this laptop
        </Button>
        <p className="mt-2 text-center text-xs text-ink-400">Your team plays from this browser. Keep it open on the day.</p>
      </div>
    </form>
  );
}
