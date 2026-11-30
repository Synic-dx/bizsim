"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";

/**
 * Keeps a screen live:
 * - re-fetches the moment the game's game_state row changes (Supabase Realtime);
 *   every admin action and phase change touches that row, so all screens update together;
 * - if an update arrives while a fetch is already running, one more fetch is queued,
 *   so the latest state is never dropped;
 * - polls as a safety net (fast when Realtime is down or when `fast` is set).
 */
export function useLive<T>(fetcher: () => Promise<T>, opts: { gameId?: string | null; fastMs?: number; slowMs?: number; fast?: boolean }) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [realtime, setRealtime] = useState(false);
  const inflight = useRef(false);
  const again = useRef(false);
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;

  const refresh = useCallback(async () => {
    if (inflight.current) {
      again.current = true; // something changed mid-fetch: fetch once more when this one ends
      return;
    }
    inflight.current = true;
    try {
      do {
        again.current = false;
        const d = await fetchRef.current();
        setData(d);
        setError(null);
      } while (again.current);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Connection problem");
    } finally {
      inflight.current = false;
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

  // safety-net polling: fast when asked or when realtime is down
  const interval = opts.fast ? opts.fastMs ?? 1500 : realtime ? opts.slowMs ?? 4000 : 1500;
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

  return { data, error, refresh, realtime };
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
