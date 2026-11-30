"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";

/**
 * Keeps a screen live:
 * - Realtime: re-fetches the moment the game's game_state row changes (every admin action
 *   and phase change touches that row, so all screens update together);
 * - Version check: once a second, reads game_state.updated_at straight from Supabase (tiny,
 *   read-only, no server function). If it changed, re-fetch at once. This covers dropped
 *   Realtime events, sleeping tabs and flaky Wi-Fi;
 * - if an update arrives while a fetch is running, one more fetch is queued (never drops the latest);
 * - a slower full poll stays as a last-resort safety net (fast when `fast` is set).
 * Returns `syncing` / `lastSync` / `realtime` for the refresh indicator.
 */
export function useLive<T>(fetcher: () => Promise<T>, opts: { gameId?: string | null; fastMs?: number; slowMs?: number; fast?: boolean }) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [realtime, setRealtime] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<number | null>(null);
  const inflight = useRef(false);
  const again = useRef(false);
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;
  const seenVersion = useRef<string | null>(null);

  const refresh = useCallback(async () => {
    if (inflight.current) {
      again.current = true; // something changed mid-fetch: fetch once more when this one ends
      return;
    }
    inflight.current = true;
    setSyncing(true);
    try {
      do {
        again.current = false;
        const d = await fetchRef.current();
        setData(d);
        setError(null);
        setLastSync(Date.now());
      } while (again.current);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connection problem");
    } finally {
      inflight.current = false;
      setSyncing(false);
    }
  }, []);

  // realtime subscription
  useEffect(() => {
    const sb = browserClient();
    if (!sb || !opts.gameId) return;
    const ch = sb
      .channel(`gs-${opts.gameId}-${Math.random().toString(36).slice(2, 8)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "game_state", filter: `game_id=eq.${opts.gameId}` }, () => refresh())
      .subscribe((status) => {
        const live = status === "SUBSCRIBED";
        setRealtime(live);
        if (live) refresh(); // catch anything that happened while (re)connecting
      });
    return () => {
      setRealtime(false);
      sb.removeChannel(ch);
    };
  }, [opts.gameId, refresh]);

  // 1-second version check against game_state.updated_at (cheap, direct to Supabase)
  useEffect(() => {
    const sb = browserClient();
    const gameId = opts.gameId;
    if (!sb || !gameId) return;
    let busy = false;
    const check = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const { data: row } = await sb.from("game_state").select("updated_at").eq("game_id", gameId).maybeSingle();
        const v = (row as { updated_at?: string } | null)?.updated_at ?? null;
        if (v && v !== seenVersion.current) {
          const first = seenVersion.current === null;
          seenVersion.current = v;
          if (!first) refresh();
        }
      } catch {
        /* offline: the safety poll and the online event will catch up */
      } finally {
        busy = false;
      }
    };
    check();
    const t = setInterval(check, 1000);
    return () => clearInterval(t);
  }, [opts.gameId, refresh]);

  // safety-net full polling
  const interval = opts.fast ? opts.fastMs ?? 1500 : opts.gameId ? opts.slowMs ?? 8000 : 1500;
  useEffect(() => {
    refresh();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, interval);
    const onWake = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onWake);
    window.addEventListener("online", onWake);
    window.addEventListener("focus", onWake);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onWake);
      window.removeEventListener("online", onWake);
      window.removeEventListener("focus", onWake);
    };
  }, [interval, refresh]);

  return { data, error, refresh, realtime, syncing, lastSync };
}

/** GET a live feed from /api/live/<kind> (runs in parallel with clicks, unlike server actions). */
export async function feed<T>(kind: string, params: Record<string, string> = {}): Promise<T> {
  const qs = new URLSearchParams(params).toString();
  const r = await fetch(`/api/live/${kind}${qs ? `?${qs}` : ""}`, { cache: "no-store" });
  if (!r.ok && r.status !== 200) throw new Error(`Connection problem (${r.status})`);
  return (await r.json()) as T;
}

/**
 * For pages that load with their own `load()` (admin Teams, Results): re-run it when the game
 * changes (Realtime), when the tab comes back, and every `ms` as a safety net. Skips while a
 * dialog or modal input is focused, so it never wipes what the admin is typing.
 */
export function useAutoReload(gameId: string | null | undefined, load: () => unknown, ms = 5000) {
  const ref = useRef(load);
  ref.current = load;
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState !== "visible") return;
      const a = document.activeElement;
      if (a && (a.tagName === "INPUT" || a.tagName === "TEXTAREA" || a.tagName === "SELECT")) return;
      ref.current();
    };
    const t = setInterval(tick, ms);
    document.addEventListener("visibilitychange", tick);
    const sb = gameId ? browserClient() : null;
    const ch = sb && gameId
      ? sb.channel(`reload-${gameId}-${Math.random().toString(36).slice(2, 8)}`)
          .on("postgres_changes", { event: "*", schema: "public", table: "game_state", filter: `game_id=eq.${gameId}` }, tick)
          .subscribe()
      : null;
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
      if (sb && ch) sb.removeChannel(ch);
    };
  }, [gameId, ms]);
}
