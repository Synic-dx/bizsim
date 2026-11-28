"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { login, searchTeamNames } from "@/actions/public";
import { PasscodeInput } from "@/app/register/RegisterForm";
import { Button, Field, InputSpinner, Notice, cx } from "./ui";

/** Team name + passcode login. Used on the landing page and /login. */
export function LoginForm({ autoFocus }: { autoFocus?: boolean }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [pass, setPass] = useState("");
  const [sugs, setSugs] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(0);
  const [searching, setSearching] = useState(false);
  const seq = useRef(0);

  useEffect(() => {
    const n = ++seq.current;
    if (!name.trim()) {
      setSugs([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      const res = await searchTeamNames(name).catch(() => []);
      if (n === seq.current) {
        setSugs(res);
        setSearching(false);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [name]);

  return (
    <form
      key={shake}
      className={cx("space-y-4", shake > 0 && "animate-shake")}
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
            className="field pr-10"
            value={name}
            autoFocus={autoFocus}
            autoComplete="username"
            onChange={(e) => { setName(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            placeholder="Your team's name"
          />
          <InputSpinner show={searching && open} label="Searching teams" />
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
      <Button type="submit" variant="primary" className="h-12 w-full text-base" loading={busy} disabled={!name.trim() || pass.length < 6}>
        Log in
      </Button>
    </form>
  );
}
