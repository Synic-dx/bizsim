"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { joinGame, logout, previewGame } from "@/actions/public";
import { Button, Logo, Notice, cx } from "@/components/ui";

const ALLOWED = /[A-HJ-NP-Z2-9]/;

export default function JoinForm() {
  const router = useRouter();
  const [chars, setChars] = useState<string[]>(Array(6).fill(""));
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const code = chars.join("");

  async function check(full: string) {
    setError(null);
    setPreview(null);
    const res = await previewGame(full);
    if (res.ok) setPreview(res.data.name);
    else setError(res.error);
  }

  function put(i: number, raw: string) {
    const clean = raw.toUpperCase().split("").filter((c) => ALLOWED.test(c));
    if (!clean.length) return;
    const next = [...chars];
    let j = i;
    for (const c of clean) {
      if (j > 5) break;
      next[j++] = c;
    }
    setChars(next);
    refs.current[Math.min(5, j)]?.focus();
    if (next.every(Boolean)) check(next.join(""));
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-16 pt-5">
      <nav className="flex items-center justify-between">
        <Logo />
        <button className="key key-ghost min-h-9 px-3 text-sm" onClick={async () => { await logout(); router.push("/login"); }}>Log out</button>
      </nav>
      <div className="my-auto py-10">
        <div className="label text-amber">Tune in</div>
        <h1 className="display mt-2 text-5xl sm:text-6xl">Enter the game code</h1>
        <p className="mt-3 text-ink-300">It&apos;s on the big screen. Six characters.</p>

        <div className="mt-8 grid grid-cols-6 gap-1.5 sm:gap-2" onPaste={(e) => { e.preventDefault(); put(0, e.clipboardData.getData("text")); }}>
          {chars.map((c, i) => (
            <input
              key={i}
              ref={(el) => { refs.current[i] = el; }}
              value={c}
              inputMode="text"
              autoCapitalize="characters"
              autoComplete="off"
              autoFocus={i === 0}
              aria-label={`Character ${i + 1}`}
              maxLength={6}
              onChange={(e) => put(i, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Backspace") {
                  e.preventDefault();
                  const next = [...chars];
                  if (next[i]) next[i] = "";
                  else if (i > 0) { next[i - 1] = ""; refs.current[i - 1]?.focus(); }
                  setChars(next);
                  setPreview(null);
                  setError(null);
                }
                if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
                if (e.key === "ArrowRight" && i < 5) refs.current[i + 1]?.focus();
              }}
              className={cx(
                "display h-14 w-full min-w-0 rounded-md border bg-ink-900 text-center text-3xl uppercase sm:h-16 sm:text-4xl shadow-[inset_0_2px_6px_rgba(0,0,0,.5)] outline-none transition-colors focus:border-amber",
                c ? "border-ink-500 text-paper" : "border-ink-700",
                preview && "border-up/60",
                error && code.length === 6 && "border-down/60",
              )}
            />
          ))}
        </div>

        <div className="mt-5 min-h-24">
          {error ? <Notice tone="error">{error}</Notice> : null}
          {preview ? (
            <div className="animate-pop space-y-3">
              <div className="panel p-4">
                <div className="label">Join</div>
                <div className="display text-3xl">{preview}?</div>
              </div>
              <Button
                variant="primary"
                className="h-14 w-full text-base"
                loading={busy}
                onClick={async () => {
                  setBusy(true);
                  const res = await joinGame(code);
                  setBusy(false);
                  if (!res.ok) return setError(res.error);
                  router.push("/play");
                }}
              >
                Join game
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
