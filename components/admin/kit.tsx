"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { GameRow } from "@/lib/game";
import type { Result } from "@/actions/public";
import { cx } from "../ui";

type Toast = { id: number; tone: "ok" | "error"; text: string };
type GameListItem = GameRow & { teams: number; selected: boolean };

interface Ctx {
  game: GameRow | null;
  games: GameListItem[];
  toast: (text: string, tone?: "ok" | "error") => void;
  run: <T>(p: Promise<Result<T>>, okText?: string) => Promise<T | undefined>;
  reload: () => void;
}

const AdminCtx = createContext<Ctx | null>(null);

export function AdminProvider({ game, games, children }: { game: GameRow | null; games: GameListItem[]; children: ReactNode }) {
  const router = useRouter();
  const [toasts, setToasts] = useState<Toast[]>([]);
  const toast = useCallback((text: string, tone: "ok" | "error" = "ok") => {
    const id = Math.random();
    setToasts((t) => [...t, { id, tone, text }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), tone === "error" ? 6000 : 2800);
  }, []);
  const reload = useCallback(() => router.refresh(), [router]);
  const run = useCallback(
    async <T,>(p: Promise<Result<T>>, okText?: string) => {
      const res = await p;
      if (!res.ok) {
        toast(res.error, "error");
        if (/Admin login required/.test(res.error)) router.push("/admin/login");
        return undefined;
      }
      if (okText) toast(okText);
      return res.data;
    },
    [toast, router],
  );
  return (
    <AdminCtx.Provider value={{ game, games, toast, run, reload }}>
      {children}
      <div className="fixed inset-x-3 bottom-3 z-[60] flex flex-col gap-2 sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-80">
        {toasts.map((t) => (
          <div key={t.id} role="status" className={cx("animate-pop rounded-md border px-4 py-3 text-sm shadow-2xl", t.tone === "ok" ? "border-up/40 bg-ink-850 text-up" : "border-down/50 bg-[#2a1310] text-down")}>
            {t.text}
          </div>
        ))}
      </div>
    </AdminCtx.Provider>
  );
}

export function useAdmin() {
  const c = useContext(AdminCtx);
  if (!c) throw new Error("useAdmin outside AdminProvider");
  return c;
}

export function PageHead({ title, sub, right }: { title: string; sub?: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="display text-4xl sm:text-5xl">{title}</h1>
        {sub ? <p className="mt-1 text-sm text-ink-400">{sub}</p> : null}
      </div>
      {right ? <div className="flex flex-wrap items-center gap-2">{right}</div> : null}
    </div>
  );
}

export function NeedGame() {
  return (
    <div className="panel p-8 text-center">
      <div className="display text-3xl">No game selected</div>
      <p className="mt-2 text-sm text-ink-400">Create or select a game on the Games page first.</p>
      <a href="/admin/games" className="key key-primary mt-4">Go to Games</a>
    </div>
  );
}

export function Json({ value }: { value: unknown }) {
  if (value === null || value === undefined) return <span className="text-ink-500">—</span>;
  return <pre className="num max-h-64 overflow-auto whitespace-pre-wrap break-all rounded bg-ink-950 p-2 text-[11px] text-ink-300">{JSON.stringify(value, null, 2)}</pre>;
}

export function StatusPill({ status }: { status: string }) {
  const c: Record<string, string> = {
    draft: "border-ink-600 text-ink-300",
    open: "border-amber/60 text-amber",
    running: "border-onair/70 text-onair",
    finished: "border-up/50 text-up",
  };
  return <span className={cx("label rounded border px-2 py-0.5", c[status] ?? "border-ink-600")}>{status}</span>;
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 sm:items-center sm:p-4" onClick={onClose}>
      <div role="dialog" aria-modal className={cx("panel max-h-[92dvh] w-full animate-pop overflow-auto p-4 sm:p-5", wide ? "max-w-4xl" : "max-w-lg")} onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="display text-3xl">{title}</h2>
          <button className="key key-ghost min-h-9 px-2" onClick={onClose} aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Ask for a reason, then run. Returns null if cancelled. */
export function askReason(what: string): string | null {
  const r = window.prompt(`${what}\n\nReason (goes in the audit log):`);
  if (r === null) return null;
  if (r.trim().length < 3) {
    window.alert("A reason of at least 3 characters is required.");
    return null;
  }
  return r.trim();
}
