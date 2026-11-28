import Link from "next/link";
import type { ReactNode } from "react";
import { LoginForm } from "@/components/LoginForm";
import { Reveal } from "@/components/Reveal";
import { ColorBars, OnAir } from "@/components/ui";
import { cx } from "@/lib/cx";
import { DEFAULT_RULES, GENRES, GENRE_CODES, PARTNERS, SLOT_CODES, SLOT_LABEL, type GenreCode } from "@/lib/constants";

// ───────────────────────────── timeline content ─────────────────────────────

const cfg = DEFAULT_RULES.slot_config;

function Mini({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("mt-5 rounded-md border border-ink-700 bg-ink-950/70 p-4", className)}>{children}</div>;
}

const STEPS: { when: string; title: string; body: ReactNode; art?: ReactNode }[] = [
  {
    when: "Days before",
    title: "Register your team",
    body: (
      <>
        The team leader picks themselves and up to two teammates from the IPM student list, chooses a team name and sets a passcode. Teams are 1 to 3
        people. Share the name and passcode with your teammates on WhatsApp.
      </>
    ),
    art: (
      <Mini className="space-y-2 text-sm">
        {["Team leader", "Teammate 2 (optional)", "Teammate 3 (optional)"].map((l, i) => (
          <div key={l} className="flex items-center gap-3">
            <span className={cx("display grid size-7 place-items-center rounded-[4px] border text-lg", i === 0 ? "border-amber bg-amber text-ink-950" : "border-ink-600 text-ink-400")}>{i + 1}</span>
            <span className={i === 0 ? "text-paper" : "text-ink-400"}>{l}</span>
          </div>
        ))}
      </Mini>
    ),
  },
  {
    when: "On the day · 20 min before",
    title: "Log in and tune in",
    body: <>Everyone on the team logs in on their phone with the team name and passcode. Then enter the 6-character game code shown on the big screen. All teammates see the same screen and can edit the same plan.</>,
    art: (
      <Mini>
        <div className="flex gap-1.5">
          {"K7Q2MX".split("").map((c, i) => (
            <span key={i} className="display grid h-12 w-9 place-items-center rounded border border-ink-600 bg-ink-900 text-3xl text-amber">{c}</span>
          ))}
        </div>
      </Mini>
    ),
  },
  {
    when: "Warm-up · 15 min",
    title: "Walkthrough and practice",
    body: <>The host walks through the rules, then everyone plays one practice round with fake money. It doesn&apos;t count, and everyone starts Round 1 fresh with ₹200 Cr.</>,
  },
  {
    when: "Every round · 2 min",
    title: "The ratings drop",
    body: (
      <>
        A headline sets the night (&ldquo;Cricket World Cup final&rdquo;). For each of the four slots you see how many viewers are watching and what % want each genre. Every viewer
        is worth ₹1 Cr. Airing a show costs more in prime time.
      </>
    ),
    art: (
      <Mini className="p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="label">
              <th className="px-4 py-2 text-left font-medium">Slot</th>
              <th className="px-4 py-2 text-right font-medium">Viewers</th>
              <th className="px-4 py-2 text-right font-medium">Show cost</th>
            </tr>
          </thead>
          <tbody className="num">
            {SLOT_CODES.map((s) => (
              <tr key={s} className="border-t border-ink-700/60">
                <td className="display px-4 py-2 text-xl">{SLOT_LABEL[s]}</td>
                <td className="px-4 py-2 text-right">{cfg[s].viewers}</td>
                <td className="px-4 py-2 text-right">₹{cfg[s].cost} Cr</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Mini>
    ),
  },
  {
    when: "Every round · 8 min",
    title: "Decide: what to air",
    body: (
      <>
        Pick a genre or a free Rerun for 7, 8, 9 and 10 PM, with at least 2 real shows. Alone on a genre, you get all its viewers. Share it and you split them. A
        crowded genre can lose money, and a quiet one can keep you safe.
      </>
    ),
    art: (
      <Mini>
        <div className="label mb-2">9 PM · 108 viewers want Crime Drama · show costs ₹20 Cr</div>
        {[
          ["Alone", 108],
          ["2 channels", 54],
          ["4 channels", 27],
          ["9 channels", 12],
        ].map(([l, v]) => (
          <div key={l} className="mb-1.5 grid grid-cols-[6.5rem_1fr_4rem] items-center gap-3 text-sm">
            <span className="text-ink-300">{l}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-ink-800">
              <span className="block h-full rounded-full" style={{ width: `${(Number(v) / 108) * 100}%`, background: "var(--g-crime)" }} />
            </span>
            <span className={cx("num text-right", Number(v) - 20 >= 0 ? "text-up" : "text-down")}>
              {Number(v) - 20 >= 0 ? "+" : "−"}₹{Math.abs(Number(v) - 20)}
            </span>
          </div>
        ))}
      </Mini>
    ),
  },
  {
    when: "Every round · same 8 min",
    title: "Decide: marketing",
    body: (
      <>
        Spend ₹0 to ₹40 Cr per slot. On a shared genre, a third of the viewers split equally between everyone airing it. The other two-thirds split by
        marketing spend. Alone on a genre? Marketing is wasted.
      </>
    ),
    art: (
      <Mini>
        <div className="flex h-9 overflow-hidden rounded">
          <div className="grid w-1/3 place-items-center bg-ink-600 text-xs font-semibold">⅓ equal</div>
          <div className="grid w-1/3 place-items-center text-xs font-semibold text-ink-950" style={{ background: "var(--g-news)" }}>you · ₹9</div>
          <div className="grid w-1/3 place-items-center text-xs font-semibold text-ink-950" style={{ background: "color-mix(in oklab, var(--g-news) 55%, #222)" }}>rival · ₹3</div>
        </div>
        <p className="mt-2 text-xs text-ink-400">⅔ split 9 : 3. Spending the same as your rival just cancels out.</p>
      </Mini>
    ),
  },
  {
    when: "Every round · optional",
    title: "Decide: one attack ad",
    body: <>Pay ₹12 Cr to cut one rival&apos;s viewers in one slot in half. The lost viewers switch off, so you gain nothing. A slot is only halved once, however many teams attack it. Every attack is public after the round.</>,
    art: (
      <Mini className="flex items-center gap-4">
        <svg viewBox="0 0 16 16" className="size-10 shrink-0 text-onair" aria-hidden>
          <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M8 0v4M8 12v4M0 8h4M12 8h4" stroke="currentColor" strokeWidth="1.4" />
        </svg>
        <div className="num text-sm">
          Rival at 9 PM: <span className="text-ink-400 line-through">80 viewers</span> → <span className="text-onair">40 viewers</span>
        </div>
      </Mini>
    ),
  },
  {
    when: "At 0:00",
    title: "Lock and reveal",
    body: <>Plans freeze and costs are paid. A team that saved nothing airs Reruns everywhere. Then the big screen reveals the night slot by slot: who aired what, how the viewers split, and who attacked whom.</>,
  },
  {
    when: "Every round · 2 min",
    title: "Results",
    body: <>Profit per slot = viewers − show cost − marketing. Take away ₹12 Cr if you attacked. Your profit card shows every slot, and the leaderboard updates.</>,
    art: (
      <Mini className="num text-sm">
        <div className="flex justify-between"><span>96 viewers</span><span className="text-up">+₹96</span></div>
        <div className="flex justify-between text-ink-400"><span>8 PM show</span><span>−₹30</span></div>
        <div className="flex justify-between text-ink-400"><span>Marketing</span><span>−₹9</span></div>
        <div className="mt-2 flex justify-between border-t border-ink-700 pt-2 font-semibold"><span>Slot profit</span><span className="text-up">+₹57 Cr</span></div>
      </Mini>
    ),
  },
  {
    when: "Six nights",
    title: "One genre spikes each night",
    body: <>Each headline pushes one genre up. Watch which one, and how many other channels will chase it.</>,
    art: (
      <Mini className="space-y-1.5 text-sm">
        {(
          [
            [1, "Season premiere week", null],
            [2, "Election results day", "NEWS"],
            [3, "Cricket World Cup final", "SPORTS"],
            [4, "Reality show finale leaks", "REALITY"],
            [5, "True crime docuseries goes viral", "CRIME"],
            [6, "Comedy festival weekend", "COMEDY"],
          ] as [number, string, GenreCode | null][]
        ).map(([n, h, g]) => (
          <div key={n} className="flex items-center gap-3">
            <span className="display w-5 text-lg text-ink-500">{n}</span>
            <span className="flex-1 truncate">{h}</span>
            <span className="flex items-center gap-1.5 text-xs text-ink-400">
              <span className="size-2 rounded-full" style={{ background: g ? GENRES[g].color : "var(--color-ink-500)" }} />
              {g ? GENRES[g].short : "Mixed"}
            </span>
          </div>
        ))}
      </Mini>
    ),
  },
  {
    when: "After Round 3 · 5 min",
    title: "Half-time",
    body: <>A short break while the leaderboard and attack log go up on screen. Talk to other teams if you like. Promises aren&apos;t binding, and no money can change hands.</>,
  },
  {
    when: "After Round 6",
    title: "Most cash wins",
    body: <>The channel with the most cash after six nights wins. On a tie, the team with more total viewers wins. The whole event takes about two hours.</>,
    art: (
      <Mini className="flex items-end justify-center gap-2 pb-0">
        {[
          [2, "h-14"],
          [1, "h-20"],
          [3, "h-10"],
        ].map(([p, h]) => (
          <div key={p} className={cx("display flex w-16 items-start justify-center rounded-t border border-b-0 border-ink-600 pt-1 text-3xl", h as string, p === 1 ? "bg-amber/25 text-amber" : "bg-ink-800 text-ink-300")}>{p}</div>
        ))}
      </Mini>
    ),
  },
];

// ───────────────────────────── page ─────────────────────────────

export default function Home() {
  return (
    <main className="overflow-x-hidden">
      {/* ── Hero: one screen ── */}
      <div className="grid min-h-dvh lg:h-dvh lg:grid-cols-[1.15fr_1fr]">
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
            <a href="#how" className="group flex items-center gap-3 text-sm text-ink-300 hover:text-paper">
              <span className="grid size-9 place-items-center rounded-full border border-ink-600 transition-colors group-hover:border-amber">
                <svg viewBox="0 0 16 16" className="size-4 animate-bounce" aria-hidden><path d="M8 3v10M3.5 8.5 8 13l4.5-4.5" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
              </span>
              How the event runs
            </a>
            <nav className="flex gap-4 text-sm text-ink-400">
              <Link href="/teams" className="hover:text-paper">Teams</Link>
              <Link href="/leaderboard" className="hover:text-paper">Leaderboard</Link>
            </nav>
          </div>
        </section>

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

            <Link href="/register" className="key h-12 w-full text-base">Register as team leader</Link>
            <p className="mt-3 text-center text-xs text-ink-400">One person registers for the team (1 to 3 people) and shares the passcode.</p>
            <p className="mt-10 text-center text-xs text-ink-500">
              Forgot your passcode? Ask an organiser. <Link href="/admin" className="hover:text-ink-300">Admin</Link>
            </p>
          </div>
        </section>
      </div>

      {/* ── How the event runs ── */}
      <section id="how" className="relative border-t border-ink-800 px-5 py-20 sm:px-10 lg:py-28">
        <ColorBars className="absolute inset-x-0 top-0 h-1.5 w-full opacity-80" />
        <Reveal from="up" className="mx-auto max-w-3xl text-center">
          <div className="label text-amber">Running order</div>
          <h2 className="display mt-2 text-[clamp(2.75rem,7vw,5.5rem)]">How the event runs</h2>
          <p className="mx-auto mt-4 max-w-xl text-ink-300">From registration to the final leaderboard, in order. About two hours on the day.</p>
        </Reveal>

        <ol className="relative mx-auto mt-16 max-w-5xl">
          {/* spine */}
          <span className="absolute bottom-0 left-4 top-0 w-px bg-gradient-to-b from-ink-700 via-ink-600 to-ink-800 md:left-1/2" aria-hidden />
          {STEPS.map((s, i) => {
            const right = i % 2 === 1;
            return (
              <li key={s.title} className="relative mb-10 pl-12 md:mb-14 md:grid md:grid-cols-2 md:gap-14 md:pl-0">
                {/* node */}
                <span
                  className="display absolute left-4 top-6 z-10 grid size-9 -translate-x-1/2 place-items-center rounded-full border border-ink-600 bg-ink-900 text-lg text-amber shadow-[0_0_0_6px_var(--color-ink-950)] md:left-1/2"
                  aria-hidden
                >
                  {i + 1}
                </span>
                <Reveal from={right ? "right" : "left"} className={cx(right ? "md:col-start-2" : "md:col-start-1 md:text-right")}>
                  <article className={cx("panel p-5 sm:p-6", !right && "md:text-left")}>
                    <div className="label text-amber">{s.when}</div>
                    <h3 className="display mt-1.5 text-4xl">{s.title}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-ink-300 sm:text-[15px]">{s.body}</p>
                    {s.art}
                  </article>
                </Reveal>
              </li>
            );
          })}
        </ol>

        <Reveal from="up" className="mx-auto mt-10 max-w-xl text-center">
          <div className="panel rack p-8">
            <div className="flex justify-center gap-1.5">
              {GENRE_CODES.map((g) => <span key={g} className="size-2 rounded-full" style={{ background: GENRES[g].color }} />)}
            </div>
            <h2 className="display mt-4 text-5xl">Ready to go on air?</h2>
            <p className="mt-2 text-sm text-ink-400">No talking to other teams while the timer is running.</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/register" className="key key-primary h-12 px-6 text-base">Register as team leader</Link>
              <a href="#" className="key h-12 px-6 text-base">Back to login</a>
            </div>
          </div>
        </Reveal>

        <footer className="mx-auto mt-16 flex max-w-5xl flex-wrap items-center justify-between gap-3 border-t border-ink-800 pt-5 text-sm text-ink-500">
          <span>Business Simulation Game · {PARTNERS.join(" × ")}</span>
          <span className="flex gap-4">
            <Link href="/teams" className="hover:text-ink-300">Teams</Link>
            <Link href="/leaderboard" className="hover:text-ink-300">Leaderboard</Link>
          </span>
        </footer>
      </section>
    </main>
  );
}
