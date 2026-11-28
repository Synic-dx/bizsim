"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { login, searchTeamNames } from "@/actions/public";
import { Button, Field, Logo, Notice, cx } from "@/components/ui";
import { PasscodeInput } from "../register/RegisterForm";

export default function LoginPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [pass, setPass] = useState("");
  const [sugs, setSugs] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);

  useEffect(() => {
    const t = setTimeout(async () => setSugs(name.trim() ? await searchTeamNames(name) : []), 200);
    return () => clearTimeout(t);
  }, [name]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-16 pt-5">
      <nav className="flex items-center justify-between">
        <Logo />
        <Link href="/register" className="key key-ghost min-h-9 px-3 text-sm">Register</Link>
      </nav>
      <div className="my-auto py-10">
        <div className="label text-amber">Team login</div>
        <h1 className="display mt-2 text-5xl sm:text-6xl">Back on air</h1>
        <form
          key={shake}
          className={cx("mt-8 space-y-4", shake > 0 && "animate-shake")}
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setError(null);
            const res = await login(name, pass);
            setBusy(false);
            if (!res.ok) {
              setError(res.error);
              setShake((s) => s + 1);
              return;
            }
            router.push(res.data.next);
          }}
        >
          <Field label="Team name">
            <div className="relative">
              <input
                className="field"
                value={name}
                autoFocus
                autoComplete="username"
                onChange={(e) => { setName(e.target.value); setOpen(true); }}
                onFocus={() => setOpen(true)}
                onBlur={() => setTimeout(() => setOpen(false), 150)}
                placeholder="Your team's name"
              />
              {open && sugs.length > 0 && !sugs.some((s) => s.toLowerCase() === name.trim().toLowerCase()) ? (
                <ul className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-md border border-ink-600 bg-ink-850 shadow-2xl">
                  {sugs.map((s) => (
                    <li key={s}>
                      <button type="button" onMouseDown={(e) => { e.preventDefault(); setName(s); setOpen(false); }} className="block w-full px-3.5 py-2.5 text-left hover:bg-ink-700">
                        {s}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </Field>
          <Field label="Passcode">
            <PasscodeInput value={pass} onChange={setPass} autoComplete="current-password" />
          </Field>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button type="submit" variant="primary" className="h-13 w-full text-base" loading={busy} disabled={!name.trim() || pass.length < 6}>
            Log in
          </Button>
          <p className="text-center text-sm text-ink-400">Forgot the passcode? An admin can reset it.</p>
        </form>
      </div>
    </main>
  );
}
