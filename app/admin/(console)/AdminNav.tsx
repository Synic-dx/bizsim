"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { adminLogout, selectGame } from "@/actions/admin";
import { useAdmin, StatusPill } from "@/components/admin/kit";
import { Logo, cx } from "@/components/ui";

const NAV = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/live", label: "Live control", hot: true },
  { href: "/admin/leaderboards", label: "Leaderboards" },
  { href: "/admin/games", label: "Games" },
  { href: "/admin/game-data", label: "Game data" },
  { href: "/admin/teams", label: "Teams" },
  { href: "/admin/students", label: "Students" },
  { href: "/admin/results", label: "Results & money" },
  { href: "/admin/settings", label: "Settings" },
  { href: "/admin/log", label: "Audit log" },
  { href: "/admin/db", label: "Database" },
];

export default function AdminNav() {
  const path = usePathname();
  const router = useRouter();
  const { game, games, run } = useAdmin();
  return (
    <>
    <div className="fixed inset-x-0 top-0 z-40 border-b border-ink-700 bg-ink-950/95 backdrop-blur md:hidden">
      <div className="flex items-center gap-2 px-3 pt-2">
        <span className="size-2 shrink-0 rounded-full bg-onair shadow-[0_0_6px] shadow-onair" />
        <select
          className="field min-h-9 flex-1 text-xs"
          aria-label="Selected game"
          value={game?.id ?? ""}
          onChange={async (e) => { await run(selectGame(e.target.value)); router.refresh(); }}
        >
          {!games.length ? <option value="">No games yet</option> : null}
          {games.map((g) => <option key={g.id} value={g.id}>{g.name} · {g.status} · {g.code}</option>)}
        </select>
        <button className="key key-ghost min-h-9 px-2 text-xs" onClick={async () => { await adminLogout(); router.push("/admin/login"); }}>Log out</button>
      </div>
      <div className="flex gap-1 overflow-x-auto px-2 py-2 scrollbar-none">
      {NAV.map((n) => (
        <Link key={n.href} href={n.href} className={cx("whitespace-nowrap rounded px-3 py-1.5 text-xs", (n.href === "/admin" ? path === "/admin" : path.startsWith(n.href)) ? "bg-ink-700 text-paper" : "text-ink-300")}>
          {n.label}
        </Link>
      ))}
      </div>
    </div>
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-ink-700/80 bg-ink-900/60 px-3 py-5 md:flex">
      <div className="px-2">
        <Logo href="/admin" stacked />
        <div className="label mt-2.5 pl-[42px] text-onair">Control room</div>
      </div>

      <div className="mt-5 px-1">
        <label className="label mb-1 block px-1">Selected game</label>
        <select
          className="field min-h-10 text-sm"
          value={game?.id ?? ""}
          onChange={async (e) => {
            await run(selectGame(e.target.value));
            router.refresh();
          }}
        >
          {!games.length ? <option value="">No games yet</option> : null}
          {games.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name} · {g.status}
            </option>
          ))}
        </select>
        {game ? (
          <div className="mt-2 flex items-center justify-between px-1">
            <span className="num text-sm tracking-widest text-amber">{game.code}</span>
            <StatusPill status={game.status} />
          </div>
        ) : null}
      </div>

      <nav className="mt-5 flex-1 space-y-0.5 overflow-auto">
        {NAV.map((n) => {
          const on = n.href === "/admin" ? path === "/admin" : path.startsWith(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              className={cx(
                "flex items-center justify-between rounded-md px-3 py-2 text-sm transition-colors",
                on ? "bg-ink-700 text-paper" : "text-ink-300 hover:bg-ink-800 hover:text-paper",
              )}
            >
              {n.label}
              {n.hot ? <span className={cx("size-1.5 rounded-full", game?.status === "running" ? "bg-onair shadow-[0_0_6px] shadow-onair" : "bg-ink-600")} /> : null}
            </Link>
          );
        })}
      </nav>

      <button
        className="key key-ghost mt-3 w-full justify-start px-3 text-sm"
        onClick={async () => {
          await adminLogout();
          router.push("/admin/login");
        }}
      >
        Log out
      </button>
    </aside>
    </>
  );
}
