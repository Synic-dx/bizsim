"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import type { GameRow } from "@/lib/game";
import type { Result } from "@/actions/public";
import { cx } from "../ui";
import { notify, promptBox } from "../dialogs";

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
  const toast = useCallback((text: string, tone: "ok" | "error" = "ok") => notify(text, tone), []);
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

/** Ask for a reason (goes in the audit log). Resolves to null if cancelled. */
export async function askReason(what: string): Promise<string | null> {
  const r = await promptBox({
    title: what,
    body: "Reason (goes in the audit log):",
    placeholder: "e.g. fixing a typo",
    ok: "Continue",
    validate: (v) => (v.trim().length < 3 ? "Give a reason of at least 3 characters." : null),
  });
  return r === null ? null : r.trim();
}
