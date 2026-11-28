import Link from "next/link";
import { ColorBars, Logo, OnAir } from "@/components/ui";
import { DEFAULT_RULES, GENRES, GENRE_CODES, SLOT_CODES, SLOT_LABEL } from "@/lib/constants";

export default function Home() {
  const cfg = DEFAULT_RULES.slot_config;
  return (
    <main className="mx-auto flex min-h-dvh max-w-6xl flex-col px-5 pb-16 pt-5 sm:px-8">
      <nav className="flex items-center justify-between">
        <Logo />
        <div className="flex items-center gap-0.5 text-sm sm:gap-1">
          <Link href="/teams" className="key key-ghost min-h-9 px-3">Teams</Link>
          <Link href="/leaderboard" className="key key-ghost min-h-9 px-3">Leaderboard</Link>
        </div>
      </nav>

      <section className="mt-10 grid items-center gap-10 lg:mt-20 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <OnAir live label="Final Round · Live event" />
          <h1 className="display mt-5 text-[clamp(3.5rem,11vw,8.5rem)]">
            Six nights.
            <br />
            Four slots.
            <br />
            <span className="text-amber">One channel</span> left standing.
          </h1>
          <p className="mt-6 max-w-lg text-base leading-relaxed text-ink-300 sm:text-lg">
            You run a TV channel. Each night you pick shows, set marketing and maybe attack a rival. Every viewer pays ₹1 Cr. Crowded genres
            lose money, and a quiet one can keep you safe. The most cash after Round 6 wins.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/register" className="key key-primary min-h-12 px-6 text-base">Register a team</Link>
            <Link href="/login" className="key min-h-12 px-6 text-base">Team login</Link>
          </div>
        </div>

        {/* The "monitor" */}
        <div className="relative">
          <div className="panel rack p-3 pt-6">
            <div className="relative overflow-hidden rounded-md border border-ink-950 shadow-[inset_0_0_40px_rgba(0,0,0,.8)]">
              <ColorBars className="aspect-[16/10] w-full" animated />
              <div className="pointer-events-none absolute inset-x-0 top-0 h-24 animate-sweep bg-gradient-to-b from-transparent via-white/[0.07] to-transparent" />
              <div className="absolute inset-x-3 bottom-3 rounded-sm bg-ink-950/85 px-3 py-2 backdrop-blur-sm sm:inset-x-6 sm:bottom-6 sm:px-4 sm:py-3">
                <div className="label text-amber">Tonight</div>
                <div className="display text-2xl sm:text-3xl">Please stand by</div>
              </div>
            </div>
            <div className="mt-3 flex items-center justify-between px-1">
              <span className="label">Studio monitor A</span>
              <span className="flex gap-1.5">
                {GENRE_CODES.map((g) => (
                  <span key={g} title={GENRES[g].name} className="size-2 rounded-full" style={{ background: GENRES[g].color }} />
                ))}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Rate card */}
      <section className="mt-14 grid gap-4 sm:mt-20 md:grid-cols-[1.4fr_1fr]">
        <div className="panel overflow-x-auto">
          <div className="flex items-center justify-between border-b border-ink-700/70 px-4 py-2.5">
            <span className="label">Rate card</span>
            <span className="label">₹1 Cr per viewer</span>
          </div>
          <table className="w-full min-w-[22rem] text-left">
            <thead>
              <tr className="label">
                <th className="px-4 py-2 font-medium">Slot</th>
                <th className="px-4 py-2 text-right font-medium">Viewers</th>
                <th className="px-4 py-2 text-right font-medium">Show cost</th>
                <th className="px-4 py-2 text-right font-medium">Break-even</th>
              </tr>
            </thead>
            <tbody className="num">
              {SLOT_CODES.map((s) => (
                <tr key={s} className="border-t border-ink-700/60">
                  <td className="display px-4 py-3 text-xl sm:text-2xl">{SLOT_LABEL[s]}</td>
                  <td className="px-4 py-3 text-right">{cfg[s].viewers}</td>
                  <td className="px-4 py-3 text-right">₹{cfg[s].cost} Cr</td>
                  <td className="px-4 py-3 text-right text-ink-400">{cfg[s].cost} viewers</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="panel p-5">
          <div className="label mb-3">Each night</div>
          <ol className="space-y-4">
            {[
              ["Air", "A genre or a free Rerun in each slot. At least 2 real shows."],
              ["Market", "₹0 to ₹40 Cr per slot. A third of a shared genre splits evenly. The other two-thirds splits by spend."],
              ["Attack", "₹12 Cr, once a night. Halves one rival's slot. Everyone sees who did it."],
            ].map(([t, d], i) => (
              <li key={t} className="flex gap-3">
                <span className="display w-6 text-2xl text-amber">{i + 1}</span>
                <div>
                  <div className="font-semibold">{t}</div>
                  <div className="text-sm text-ink-400">{d}</div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <footer className="mt-16 flex flex-wrap items-center justify-between gap-3 border-t border-ink-800 pt-5 text-sm text-ink-500">
        <span>Final Round · run by Analytica</span>
        <Link href="/admin" className="hover:text-ink-300">Admin</Link>
      </footer>
    </main>
  );
}
