"use client";

import { useEffect, useState } from "react";
import { cx } from "@/lib/cx";

/**
 * Small refresh button for the top-right corner. Spins while the screen is syncing with the
 * host's backend (automatic or tapped); the dot shows the live connection (green = instant
 * updates, amber = checking every second, red = offline / error).
 */
export function SyncButton({
  syncing, lastSync, realtime, error, onRefresh, className, size = "md",
}: {
  syncing: boolean; lastSync: number | null; realtime: boolean; error?: string | null; onRefresh: () => void; className?: string; size?: "md" | "xl";
}) {
  const [spin, setSpin] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, []);
  // keep spinning a moment so a fast sync is still visible
  useEffect(() => {
    if (syncing) { setSpin(true); return; }
    const t = setTimeout(() => setSpin(false), 450);
    return () => clearTimeout(t);
  }, [syncing]);

  const ago = lastSync ? Math.max(0, Math.round((Date.now() - lastSync) / 1000)) : null;
  const tone = error ? "bg-down" : realtime ? "bg-up" : "bg-amber";
  const label = error ? `Connection problem: ${error}. Tap to retry.` : `${realtime ? "Live" : "Checking every second"} · synced ${ago === null ? "…" : ago < 2 ? "just now" : `${ago}s ago`}. Tap to refresh.`;
  const xl = size === "xl";
  return (
    <button
      type="button"
      onClick={() => { setSpin(true); onRefresh(); }}
      title={label}
      aria-label={label}
      className={cx(
        "relative grid shrink-0 place-items-center rounded-full border border-ink-600 bg-ink-850 text-ink-300 transition-colors hover:border-ink-400 hover:text-paper active:scale-95",
        xl ? "size-11" : "size-8",
        className,
      )}
    >
      <svg viewBox="0 0 24 24" className={cx(xl ? "size-5" : "size-4", spin && "animate-spin")} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
        <path d="M21 4v5h-5" />
      </svg>
      <span className={cx("absolute -right-0.5 -top-0.5 rounded-full ring-2 ring-ink-950", xl ? "size-3" : "size-2.5", tone, !error && "animate-pulse")} />
    </button>
  );
}
