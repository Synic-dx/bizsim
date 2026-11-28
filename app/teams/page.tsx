import Link from "next/link";
import { publicTeams } from "@/actions/public";
import { Empty, Logo, Notice } from "@/components/ui";

export const dynamic = "force-dynamic";
export const metadata = { title: "Teams" };

export default async function TeamsPage() {
  let teams: Awaited<ReturnType<typeof publicTeams>> = [];
  let err: string | null = null;
  try {
    teams = await publicTeams();
  } catch (e) {
    err = e instanceof Error ? e.message : String(e);
  }
  return (
    <main className="mx-auto min-h-dvh max-w-5xl px-5 pb-20 pt-5 sm:px-8">
      <nav className="flex items-center justify-between">
        <Logo />
        <Link href="/leaderboard" className="key key-ghost min-h-9 px-3 text-sm">Leaderboard</Link>
      </nav>
      <div className="mt-10 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-5xl sm:text-6xl">Teams</h1>
          <p className="mt-2 max-w-xl text-ink-300">
            Every registered team and who registered it. If you were added without asking, tell Analytica and an admin will remove you.
          </p>
        </div>
        <div className="num text-ink-400">{teams.length} teams</div>
      </div>
      <div className="mt-8">
        {err ? <Notice tone="error">{err}</Notice> : null}
        {!err && teams.length === 0 ? <Empty title="No teams yet">Be the first to <Link className="text-amber underline" href="/register">register</Link>.</Empty> : null}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map((t, i) => (
            <article key={t.id} className="panel animate-rise p-4" style={{ animationDelay: `${Math.min(i, 20) * 30}ms` }}>
              <div className="flex items-start justify-between gap-2">
                <h2 className="display min-w-0 break-words text-3xl">{t.name}</h2>
                {!t.active ? <span className="label text-down">inactive</span> : null}
              </div>
              <ul className="mt-3 space-y-1 text-sm">
                {t.members.map((m) => (
                  <li key={m.roll_no} className="flex justify-between gap-2">
                    <span>{m.name}</span>
                    <span className="num text-ink-400">{m.roll_no}</span>
                  </li>
                ))}
              </ul>
              <div className="mt-3 border-t border-ink-700/70 pt-2 text-xs text-ink-400">
                Registered by {t.creator ? <span className="text-ink-200">{t.creator.name}</span> : "an admin"}
              </div>
            </article>
          ))}
        </div>
      </div>
    </main>
  );
}
