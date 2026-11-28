import Link from "next/link";
import { LoginForm } from "@/components/LoginForm";
import { ColorBars, OnAir } from "@/components/ui";
import { PARTNERS } from "@/lib/constants";

export default function Home() {
  return (
    <main className="grid min-h-dvh lg:h-dvh lg:grid-cols-[1.15fr_1fr] lg:overflow-hidden">
      {/* Left: identity only */}
      <section className="relative flex flex-col justify-between overflow-hidden border-ink-800 px-6 pb-6 pt-8 sm:px-10 lg:border-r lg:px-14 lg:py-12">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 animate-sweep bg-gradient-to-b from-transparent via-white/[0.025] to-transparent" />
        <OnAir live label="Final Round · Live event" className="self-start" />

        <div className="my-10 lg:my-0">
          <h1 className="display text-[clamp(3.25rem,9vw,8.5rem)]">
            Business
            <br />
            <span className="text-amber">Simulation</span>
            <br />
            Game
          </h1>
          <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-base font-medium text-ink-200 sm:text-lg">
            {PARTNERS.map((p, i) => (
              <span key={p} className="flex items-center gap-3">
                {i > 0 ? <span className="text-onair" aria-hidden>×</span> : null}
                {p}
              </span>
            ))}
          </p>
          <p className="mt-4 max-w-md text-sm leading-relaxed text-ink-400 sm:text-base">
            Run a TV channel for six nights. Pick shows, spend on marketing, attack rivals. Most cash wins.
          </p>
        </div>

        <div className="flex items-end justify-between gap-6">
          <ColorBars className="h-8 w-44 rounded-sm opacity-90 sm:h-10 sm:w-56" />
          <nav className="flex gap-4 text-sm text-ink-400">
            <Link href="/teams" className="hover:text-paper">Teams</Link>
            <Link href="/leaderboard" className="hover:text-paper">Leaderboard</Link>
          </nav>
        </div>
      </section>

      {/* Right: get in */}
      <section className="flex items-center justify-center bg-ink-900/50 px-5 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <div className="label text-amber">Team login</div>
          <h2 className="display mt-1 text-5xl">Back on air</h2>
          <div className="mt-6">
            <LoginForm />
          </div>

          <div className="my-7 flex items-center gap-3">
            <span className="h-px flex-1 bg-ink-700" />
            <span className="label">New team?</span>
            <span className="h-px flex-1 bg-ink-700" />
          </div>

          <Link href="/register" className="key h-12 w-full text-base">
            Register as team leader
          </Link>
          <p className="mt-3 text-center text-xs text-ink-400">
            One person registers for the team (1 to 3 people) and shares the passcode.
          </p>

          <p className="mt-10 text-center text-xs text-ink-500">
            Forgot your passcode? Ask an organiser. <Link href="/admin" className="hover:text-ink-300">Admin</Link>
          </p>
        </div>
      </section>
    </main>
  );
}
