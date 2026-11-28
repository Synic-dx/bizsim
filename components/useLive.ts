"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase-browser";

/**
 * Polls `fetcher` and re-fetches instantly when the game's game_state row changes
 * (Supabase Realtime). If Realtime is down, polling keeps every screen moving.
 */
export function useLive<T>(fetcher: () => Promise<T>, opts: { gameId?: string | null; fastMs?: number; slowMs?: number; fast?: boolean }) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [realtime, setRealtime] = useState(false);
  const inflight = useRef(false);
  const fetchRef = useRef(fetcher);
  fetchRef.current = fetcher;

  const refresh = useCallback(async () => {
    if (inflight.current) return;
    inflight.current = true;
    try {
      const d = await fetchRef.current();
      setData(d);
      setError(null);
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
      .channel(`gs-${opts.gameId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "game_state", filter: `game_id=eq.${opts.gameId}` }, () => refresh())
      .subscribe((status) => setRealtime(status === "SUBSCRIBED"));
    return () => {
      setRealtime(false);
      sb.removeChannel(ch);
    };
  }, [opts.gameId, refresh]);

  // polling: fast when needed or when realtime is down
  const interval = opts.fast ? opts.fastMs ?? 2000 : realtime ? opts.slowMs ?? 6000 : 3000;
  useEffect(() => {
    refresh();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") refresh();
    }, interval);
    const onVis = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [interval, refresh]);

  return { data, error, refresh, realtime };
}
