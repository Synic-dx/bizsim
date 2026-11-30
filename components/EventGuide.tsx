import Link from "next/link";
import type { ReactNode } from "react";
import { Reveal } from "./Reveal";
import { ColorBars } from "./ui";
import { cx } from "@/lib/cx";
import { DEFAULT_RULES, GENRES, GENRE_CODES, PARTNERS, SLOT_CODES, SLOT_LABEL } from "@/lib/constants";

const cfg = DEFAULT_RULES.slot_config;

// ───────────────────────────── small building blocks ─────────────────────────────

function Box({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("mt-5 overflow-x-auto rounded-md border border-ink-700 bg-ink-950/70", className)}>{children}</div>;
}

function Table({ head, rows, note, align }: { head: string[]; rows: ReactNode[][]; note?: ReactNode; align?: ("l" | "r")[] }) {
  return (
    <Box>
      <table className="w-full min-w-[34rem] text-sm">
        <thead>
          <tr className="label border-b border-ink-700">
            {head.map((h, i) => (
              <th key={i} className={cx("whitespace-nowrap px-3 py-2 font-medium", align?.[i] === "r" ? "text-right" : "text-left")}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="num">
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-ink-800">
              {r.map((c, j) => (
                <td key={j} className={cx("px-3 py-2", align?.[j] === "r" ? "whitespace-nowrap text-right" : "text-left", j === 0 && "font-sans text-ink-200")}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {note ? <p className="border-t border-ink-800 px-3 py-2 text-xs text-ink-400">{note}</p> : null}
    </Box>
  );
}

function Bullets({ items }: { items: ReactNode[] }) {
  return (
    <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-ink-300 sm:text-[15px]">
      {items.map((it, i) => (
        <li key={i} className="flex gap-2.5">
          <span className="mt-2 size-1 shrink-0 rounded-full bg-amber" />
          <span>{it}</span>
        </li>
      ))}
    </ul>
  );
}

function Example({ children }: { children: ReactNode }) {
  return (
    <div className="mt-4 rounded-md border-l-2 border-amber bg-amber/[0.05] px-4 py-3 text-sm leading-relaxed text-ink-200">
      <span className="label mr-2 text-amber">Example</span>
      {children}
    </div>
  );
}

const up = (v: number) => <span className="text-up">₹{v} Cr</span>;
const down = (v: number) => <span className="text-down">−₹{Math.abs(v)} Cr</span>;
const b = (t: ReactNode) => <b className="font-semibold text-paper">{t}</b>;

// ───────────────────────────── the running order ─────────────────────────────

type Step = { when: string; title: string; body: ReactNode };

const BEFORE: Step[] = [
  {
    when: "Before the event",
    title: "Register your team",
    body: (
      <>
        <p>The team leader registers on the laptop you&apos;ll play from. That&apos;s it: no passwords, no codes.</p>
        <Bullets
          items={[
            <>Teams are {b("1 or 2 players")}. Add your teammate while registering.</>,
            <>Pick a team name. It&apos;s your channel&apos;s name for the night.</>,
          ]}
        />
      </>
    ),
  },
  {
    when: "On the day",
    title: "Open your laptop",
    body: <p>Open the site on the same laptop and you&apos;re in. When the host starts the game, your team appears on the big screen.</p>,
  },
  {
    when: "Warm-up",
    title: "Practice round",
    body: <p>One round with fake money to learn the controls. Then everyone starts the real game with {b("₹200 Cr")}.</p>,
  },
];

const ROUND: Step[] = [
  {
    when: "Every round",
    title: "The ratings drop",
    body: (
      <>
        <p>
          Tonight&apos;s headline appears with what each slot&apos;s audience wants to watch. {b("Every viewer you win pays ₹1 Cr.")} Prime time has more viewers, but shows
          cost more:
        </p>
        <Table
          head={["Slot", "Viewers", "Show cost"]}
          align={["l", "r", "r"]}
          rows={SLOT_CODES.map((s) => [SLOT_LABEL[s], cfg[s].viewers, `₹${cfg[s].cost} Cr`])}
          note="A Rerun is free but earns nothing."
        />
      </>
    ),
  },
  {
    when: "3 minutes · Choice 1",
    title: "Pick your shows",
    body: (
      <>
        <p>
          Choose a genre for each slot, with {b("at least 2 real shows")}. Alone on a genre, you get all its viewers. Share it, and you split them.
        </p>
        <Example>
          108 viewers want Crime Drama at 9 PM (show costs ₹20 Cr). Alone you make {up(88)}. With 3 rivals you make {up(7)}. With 8 rivals you lose {down(-8)}.
        </Example>
      </>
    ),
  },
  {
    when: "3 minutes · Choice 2",
    title: "Market your shows",
    body: (
      <>
        <p>Spend up to {b("₹40 Cr per slot")} to win a bigger share of a genre you&apos;re sharing.</p>
        <div className="mt-4 flex h-10 overflow-hidden rounded text-xs font-semibold">
          <div className="grid w-1/3 place-items-center bg-ink-600">⅓ split equally</div>
          <div className="grid w-2/3 place-items-center text-ink-950" style={{ background: "var(--g-news)" }}>⅔ split by marketing spend</div>
        </div>
        <p className="mt-3 text-sm text-ink-400">Alone on a genre? Don&apos;t bother: marketing is wasted. Spend the same as your rival and you just cancel each other out.</p>
      </>
    ),
  },
  {
    when: "3 minutes · Choice 3 (optional)",
    title: "Attack a rival",
    body: (
      <Box className="mt-0 flex items-center gap-4 p-4">
        <svg viewBox="0 0 16 16" className="size-10 shrink-0 text-onair" aria-hidden>
          <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <path d="M8 0v4M8 12v4M0 8h4M12 8h4" stroke="currentColor" strokeWidth="1.4" />
        </svg>
        <p className="text-sm text-ink-200">
          Pay {b("₹12 Cr")} to {b("halve one rival's viewers")} in one slot. You don&apos;t gain them. One attack per round, and everyone sees who did it.
        </p>
      </Box>
    ),
  },
  {
    when: "When you're ready",
    title: "Tell the host you're done",
    body: (
      <p>
        Your plan saves as you go. Press {b("We’re done, OK to lock")} when you&apos;re finished. When the timer hits zero, every plan locks. {b("No talking to other teams")} while
        it runs.
      </p>
    ),
  },
  {
    when: "Then",
    title: "Reveal and results",
    body: (
      <p>
        The big screen reveals each slot: who aired what, who won the viewers, and who got attacked. Your profit for the round is your viewers minus show costs, marketing
        and any attack. The leaderboard updates.
      </p>
    ),
  },
];

const AFTER: Step[] = [
  {
    when: "After Round 7",
    title: "Half-time",
    body: <p>A short break with the leaderboard on screen. Then seven more rounds.</p>,
  },
  {
    when: "After Round 14",
    title: "Most cash wins",
    body: (
      <>
        <p>The channel with the most cash after Round 14 wins. On a tie, more total viewers wins.</p>
        <Box className="flex items-end justify-center gap-2 px-4 pb-0 pt-4">
          {[
            [2, "h-14"],
            [1, "h-20"],
            [3, "h-10"],
          ].map(([p, h]) => (
            <div key={p} className={cx("display flex w-16 items-start justify-center rounded-t border border-b-0 border-ink-600 pt-1 text-3xl", h as string, p === 1 ? "bg-amber/25 text-amber" : "bg-ink-800 text-ink-300")}>{p}</div>
          ))}
        </Box>
      </>
    ),
  },
];

// ───────────────────────────── rendering ─────────────────────────────

function Timeline({ steps, start }: { steps: Step[]; start: number }) {
  return (
    <ol className="relative mx-auto max-w-4xl">
      <span className="absolute bottom-0 left-4 top-0 w-px bg-gradient-to-b from-ink-700 via-ink-600 to-ink-800 sm:left-5" aria-hidden />
      {steps.map((s, i) => {
        const n = start + i;
        return (
          <li key={s.title} className="relative mb-8 pl-12 sm:mb-10 sm:pl-16">
            <span
              className="display absolute left-4 top-5 z-10 grid size-9 -translate-x-1/2 place-items-center rounded-full border border-ink-600 bg-ink-900 text-lg text-amber shadow-[0_0_0_6px_var(--color-ink-950)] sm:left-5 sm:size-10 sm:text-xl"
              aria-hidden
            >
              {n}
            </span>
            <Reveal from={n % 2 === 0 ? "right" : "left"}>
              <article className="panel p-5 sm:p-7">
                <div className="label text-amber">{s.when}</div>
                <h3 className="display mt-1.5 text-4xl sm:text-5xl">{s.title}</h3>
                <div className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-300 sm:text-[15px]">{s.body}</div>
              </article>
            </Reveal>
          </li>
        );
      })}
    </ol>
  );
}

function Chapter({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: ReactNode }) {
  return (
    <Reveal from="up" className="mx-auto mb-12 mt-6 max-w-3xl text-center">
      <div className="label text-amber">{eyebrow}</div>
      <h2 className="display mt-2 text-[clamp(2.5rem,6vw,4.5rem)]">{title}</h2>
      {sub ? <p className="mx-auto mt-3 max-w-xl text-ink-300">{sub}</p> : null}
    </Reveal>
  );
}

export function EventGuide() {
  return (
    <section id="how" className="relative border-t border-ink-800 px-5 py-20 sm:px-10 lg:py-28">
      <ColorBars className="absolute inset-x-0 top-0 h-1.5 w-full opacity-80" />

      {/* The game in one minute */}
      <Reveal from="up" className="mx-auto max-w-3xl text-center">
        <div className="label text-amber">How to play</div>
        <h2 className="display mt-2 text-[clamp(2.75rem,7vw,5.5rem)]">Run a TV channel</h2>
        <p className="mx-auto mt-4 max-w-xl text-ink-300">
          Each night, choose what to air in 4 time slots. Win viewers, earn money, avoid crowded genres. Most cash after 14 nights wins.
        </p>
      </Reveal>
      <div className="mx-auto mt-10 grid max-w-4xl grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["₹200 Cr", "to start"],
          ["₹1 Cr", "per viewer"],
          ["3 min", "to decide"],
          ["14 nights", "most cash wins"],
        ].map(([v, l], i) => (
          <Reveal key={l} from="up" delay={i * 90}>
            <div className="panel p-4 text-center">
              <div className="display text-4xl text-amber">{v}</div>
              <div className="label mt-1">{l}</div>
            </div>
          </Reveal>
        ))}
      </div>

      {/* What to bring */}
      <Reveal from="up" className="mx-auto mt-10 max-w-4xl">
        <div className="panel grid gap-4 p-5 sm:grid-cols-3 sm:p-6">
          {[
            ["Bring", "The laptop you registered on, charged, with its charger."],
            ["Same browser", "Use the same browser you registered in. It keeps you signed in."],
            ["Stay online", "Join the venue Wi-Fi, or keep a phone hotspot ready."],
          ].map(([t, d]) => (
            <div key={t}>
              <div className="label text-amber">{t}</div>
              <p className="mt-1 text-sm text-ink-300">{d}</p>
            </div>
          ))}
        </div>
      </Reveal>

      <div className="mt-20">
        <Chapter eyebrow="Part 1" title="Getting in" />
        <Timeline steps={BEFORE} start={1} />
      </div>

      <div className="mt-10">
        <Chapter eyebrow="Part 2" title="Every round" sub="About 10 minutes, 14 times." />
        <Timeline steps={ROUND} start={BEFORE.length + 1} />
      </div>

      <div className="mt-10">
        <Chapter eyebrow="Part 3" title="The finish" />
        <Timeline steps={AFTER} start={BEFORE.length + ROUND.length + 1} />
      </div>

      {/* Tips */}
      <div className="mt-16">
        <Chapter eyebrow="Before you play" title="Quick tips" />
        <div className="mx-auto grid max-w-4xl gap-3 sm:grid-cols-2">
          {[
            ["Avoid the crowd", "The most popular genre is only good if few teams pick it. A quieter genre all to yourself often pays more."],
            ["Cheap slots are safe", `7 PM and 10 PM cost just ₹${cfg["7PM"].cost} and ₹${cfg["10PM"].cost} Cr. Even a small audience there is profit.`],
            ["Don't market alone", "Marketing only matters on a genre you share. If you're alone, it's money thrown away."],
            ["Mind your cash", "You can't spend more than you have. A bad night early hurts every round after it."],
          ].map(([t, d], i) => (
            <Reveal key={t} from={i % 2 ? "right" : "left"}>
              <div className="panel h-full p-4">
                <div className="font-semibold">{t}</div>
                <p className="mt-1 text-sm text-ink-400">{d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>

      {/* Cheat sheet */}
      <div className="mt-16">
        <Chapter eyebrow="Keep this handy" title="Cheat sheet" />
        <Reveal from="up" className="mx-auto max-w-3xl">
          <div className="panel rack p-6 sm:p-8">
            <Bullets
              items={[
                <>Start with {b("₹200 Cr")}. Every viewer pays {b("₹1 Cr")}.</>,
                <>Pick a show for each slot, with {b("at least 2 real shows")}. Reruns are free but earn nothing.</>,
                <>Shows cost ₹{cfg["7PM"].cost} / ₹{cfg["8PM"].cost} / ₹{cfg["9PM"].cost} / ₹{cfg["10PM"].cost} Cr at 7 / 8 / 9 / 10 PM.</>,
                <>Alone on a genre = all its viewers. Shared = split, mostly by marketing.</>,
                <>Marketing: up to ₹40 Cr per slot. Attack: ₹12 Cr, halves one rival&apos;s slot, once a round.</>,
                <>3 minutes to decide. No talking to other teams while the timer runs.</>,
              ]}
            />
            <div className="mt-6 flex justify-center gap-1.5">
              {GENRE_CODES.map((g) => <span key={g} title={GENRES[g].name} className="size-2 rounded-full" style={{ background: GENRES[g].color }} />)}
            </div>
          </div>
        </Reveal>
      </div>

      {/* CTA */}
      <Reveal from="up" className="mx-auto mt-20 max-w-xl text-center">
        <h2 className="display text-5xl">Ready to go on air?</h2>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <a href="#" className="key key-primary h-12 px-6 text-base">Register as team leader ↑</a>
        </div>
      </Reveal>

      <footer className="mx-auto mt-16 flex max-w-4xl flex-wrap items-center justify-between gap-3 border-t border-ink-800 pt-5 text-sm text-ink-500">
        <span>Business Simulation Game · {PARTNERS.join(" × ")}</span>
        <span className="flex gap-4">
          <Link href="/teams" className="hover:text-ink-300">Teams</Link>
          <Link href="/leaderboard" className="hover:text-ink-300">Leaderboard</Link>
        </span>
      </footer>
    </section>
  );
}
