import Link from "next/link";
import type { ReactNode } from "react";
import { Reveal } from "./Reveal";
import { ColorBars } from "./ui";
import { cx } from "@/lib/cx";
import { DEFAULT_RULES, GENRES, GENRE_CODES, PARTNERS, SLOT_CODES, SLOT_LABEL, type GenreCode } from "@/lib/constants";

const cfg = DEFAULT_RULES.slot_config;

// ───────────────────────────── small building blocks ─────────────────────────────

function Box({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("mt-5 overflow-x-auto rounded-md border border-ink-700 bg-ink-950/70", className)}>{children}</div>;
}

function Table({ head, rows, note, align }: { head: string[]; rows: ReactNode[][]; note?: ReactNode; align?: ("l" | "r")[] }) {
  return (
    <Box>
      <table className="w-full min-w-[30rem] text-sm">
        <thead>
          <tr className="label border-b border-ink-700">
            {head.map((h, i) => (
              <th key={i} className={cx("px-3 py-2 font-medium", align?.[i] === "r" ? "text-right" : "text-left")}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="num">
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-ink-800">
              {r.map((c, j) => (
                <td key={j} className={cx("px-3 py-2", align?.[j] === "r" ? "text-right" : "text-left", j === 0 && "font-sans text-ink-200")}>{c}</td>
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
const money = (v: number) => (v >= 0 ? up(v) : down(v));
const b = (t: ReactNode) => <b className="font-semibold text-paper">{t}</b>;

// ───────────────────────────── the running order ─────────────────────────────

type Step = { when: string; title: string; body: ReactNode };

const BEFORE: Step[] = [
  {
    when: "Days before the event",
    title: "Register your team",
    body: (
      <>
        <p>One person registers for the whole team, as the team leader. No login is needed to register.</p>
        <Bullets
          items={[
            <>Search for yourself in the IPM student list by name or roll number. Type 2 or more characters and up to 8 matches appear (Name · Roll number · Batch). &ldquo;shin&rdquo; finds Shinjan Garain, and &ldquo;2025IPM12&rdquo; finds 2025IPM120 to 2025IPM129.</>,
            <>Add up to 2 teammates the same way, or leave those boxes empty. Teams are {b("1 to 3 people")}, and batches can mix.</>,
            <>Only people on the list can be picked, never free text. Anyone already in a team is greyed out as &ldquo;Already in team …&rdquo;. {b("Nobody can be in two teams.")}</>,
            <>Pick a team name: 3 to 24 characters, letters, numbers, spaces, - and _. It is checked live as you type. &ldquo;Prime Time&rdquo;, &ldquo;prime time&rdquo; and &ldquo; Prime  Time &rdquo; all count as the same name.</>,
            <>Set a team passcode of 6 to 20 characters and type it twice. Share the team name and passcode with your teammates on WhatsApp.</>,
            <>If two teams pick the same student at the same moment, the first to submit gets them. The other team sees who was taken, and the rest of their form stays filled in.</>,
          ]}
        />
        <p className="mt-3">
          After registering, teams can&apos;t change their own members. The public <Link href="/teams" className="text-amber underline">Teams page</Link> shows every team and who
          registered it. If someone added you without asking, tell Analytica and an admin will remove you. Forgot the passcode? An admin can reset it.
        </p>
      </>
    ),
  },
  {
    when: "On the day · 20 min before Round 1",
    title: "Log in and join the game",
    body: (
      <>
        <Bullets
          items={[
            <>Every team member opens the app link shown on the big screen and logs in with the {b("team name and passcode")}. Any number of phones can be logged in to one team.</>,
            <>Enter the {b("6-character game code")} from the big screen (for example K7Q2MX). It isn&apos;t case sensitive and never uses 0, O, 1 or I. The app shows the game&apos;s name so you can confirm it.</>,
            <>A team joins once. After that, logging in takes you straight to the game. Everyone on the team sees the same screen.</>,
            <>Joining closes when Round 1 starts. Arrive late and an admin can still add you: you start with ₹200 Cr and air Reruns for any rounds you missed.</>,
            <>5 wrong passcodes lock a team name for 10 minutes.</>,
          ]}
        />
      </>
    ),
  },
  {
    when: "10 min + 5 min",
    title: "Walkthrough, then a practice round",
    body: (
      <p>
        The host walks through the rules using the cheat sheet. Then everyone plays one practice round with fake money, so you learn the app. Practice money is wiped when
        Round 1 starts, and every team begins the real game at {b("₹200 Cr")}.
      </p>
    ),
  },
];

const ROUND: Step[] = [
  {
    when: "Step 1 · 2 min",
    title: "The ratings drop",
    body: (
      <>
        <p>
          The host starts the round. Tonight&apos;s headline appears (like &ldquo;Cricket World Cup final&rdquo;), along with what % of each slot&apos;s viewers want each of the 6 genres:
          Crime Drama, Reality, News, Comedy, Sports and Documentary. In every slot the 6 numbers add up to 100%, always in multiples of 5%.
        </p>
        <p className="mt-3">
          Each slot has a fixed number of viewers, and {b("every viewer pays ₹1 Cr")}. So a slot&apos;s viewer count is also the most money it can pay out to all channels put
          together. Airing a show costs the same for every genre, but more in prime time:
        </p>
        <Table
          head={["Slot", "Viewers", "Most it pays out", "Show cost", "Break-even"]}
          align={["l", "r", "r", "r", "r"]}
          rows={[
            ...SLOT_CODES.map((s) => [SLOT_LABEL[s], cfg[s].viewers, `₹${cfg[s].viewers} Cr`, `₹${cfg[s].cost} Cr`, `${cfg[s].cost} viewers`]),
            ["Whole night", 600, "₹600 Cr", "", ""],
          ]}
          note="Viewer numbers divide cleanly by 2, 3, 4, 5, 6 and 12, so splits stay simple. A Rerun is free but earns ₹0."
        />
        <p className="mt-4">
          {b("Why prime time costs more.")} 8 PM and 9 PM have the biggest pies, but you need 30 or 20 viewers just to cover the show. If too many channels crowd in, someone
          loses money. 7 PM and 10 PM are smaller but cheap, so even a small audience is profit. Every night you choose: fight for prime time, or quietly farm the cheap slots.
        </p>
        <Example>
          At 7 PM there are 120 viewers and 40% want News, so 48 viewers want News. If you are the only channel airing News at 7 PM, you get all 48 viewers = ₹48 Cr, minus the
          ₹8 Cr show cost = {up(40)} profit. If no channel airs News, those 48 viewers switch off and that money is never paid to anyone.
        </Example>
      </>
    ),
  },
  {
    when: "Step 2 · 8 min · Choice 1 of 3",
    title: "What to air in each slot",
    body: (
      <>
        <p>
          Pick one genre, or a Rerun, for 7, 8, 9 and 10 PM, with {b("at least 2 real shows")} (waived only if your cash drops under ₹11 Cr, the cost of the two cheapest
          slots). Alone on a genre, you get all its viewers. If others pick it too, you share them.
        </p>
        <p className="mt-3">9 PM has 180 viewers and a show costs ₹20 Cr. 60% want Crime Drama (108 viewers) and 20% want Comedy (36 viewers):</p>
        <Table
          head={["What happens", "Your viewers", "Your profit"]}
          align={["l", "r", "r"]}
          rows={[
            ["You air Crime Drama, alone", "108", <>108 − 20 = {up(88)}</>],
            ["You + 1 other air it, nobody markets", "108 ÷ 2 = 54", <>54 − 20 = {up(34)}</>],
            ["You + 3 others, nobody markets", "108 ÷ 4 = 27", <>27 − 20 = {up(7)}</>],
            ["You + 8 others, nobody markets", "108 ÷ 9 = 12", <>12 − 20 = {down(-8)}</>],
            ["You air Comedy, alone", "36", <>36 − 20 = {up(16)}</>],
          ]}
          note="The popular genre is great if only a few channels pick it, and a loss if everyone piles in."
        />
      </>
    ),
  },
  {
    when: "Step 2 · same 8 min · Choice 2 of 3",
    title: "Marketing",
    body: (
      <>
        <p>
          Spend {b("₹0 to ₹40 Cr per slot")}, in whole crores. Marketing decides most of how a shared genre is split:
        </p>
        <Bullets
          items={[
            <>{b("1/3 of the genre's viewers")} are split equally between every channel airing it, even ones that spent nothing.</>,
            <>{b("2/3 are split by marketing")}: your part = 2/3 of the viewers × your marketing ÷ everyone&apos;s marketing on that genre in that slot.</>,
            <>If nobody on the genre spends anything, all the viewers are split equally. If you are alone on the genre, you get everything anyway, so marketing is wasted.</>,
          ]}
        />
        <div className="mt-5 flex h-10 overflow-hidden rounded text-xs font-semibold">
          <div className="grid w-1/3 place-items-center bg-ink-600">⅓ split equally</div>
          <div className="grid w-1/2 place-items-center text-ink-950" style={{ background: "var(--g-crime)" }}>you · ₹9</div>
          <div className="grid w-1/6 place-items-center text-ink-950" style={{ background: "color-mix(in oklab, var(--g-crime) 55%, #222)" }}>rival · ₹3</div>
        </div>
        <p className="mt-4">8 PM, show costs ₹30 Cr. 60% of 240 want Crime Drama = 144 viewers. You and one rival air it. The equal third is 48 viewers (24 each) and the marketing part is 96:</p>
        <Table
          head={["Marketing", "Your viewers", "Rival's viewers", "Your profit", "Rival's profit"]}
          align={["l", "r", "r", "r", "r"]}
          rows={[
            ["You ₹9, rival ₹3", "24 + 96×9/12 = 96", "24 + 96×3/12 = 48", <>96 − 30 − 9 = {up(57)}</>, <>48 − 30 − 3 = {up(15)}</>],
            ["You ₹9, rival ₹0", "24 + 96 = 120", "24 + 0 = 24", <>120 − 30 − 9 = {up(81)}</>, <>24 − 30 = {down(-6)}</>],
            ["Both ₹0", "72", "72", <>72 − 30 = {up(42)}</>, up(42)],
            ["Both ₹9", "24 + 48 = 72", "24 + 48 = 72", <>72 − 30 − 9 = {up(33)}</>, up(33)],
            ["You ₹9, nobody else airs it", "All 144", "—", <>144 − 30 − 9 = {up(105)}</>, "₹9 Cr wasted"],
          ]}
        />
        <Example>
          With 3 channels it works the same way. Same 144 viewers; you spend ₹8 Cr, B spends ₹4 Cr, C spends ₹0. The equal third (48) gives 16 each. The marketing part (96)
          splits 8 : 4 : 0, so 64, 32 and 0. Final viewers: you {b("80")}, B {b("48")}, C {b("16")}.
        </Example>
        <p className="mt-4">
          {b("What this teaches:")} outspending your rival wins you viewers, but skipping marketing doesn&apos;t wipe you out, because you still get your part of the equal third.
          If both sides spend the same, you cancel each other out and both lose money (₹33 Cr each instead of ₹42 Cr).
        </p>
      </>
    ),
  },
  {
    when: "Step 2 · same 8 min · Choice 3 of 3 (optional)",
    title: "One attack ad",
    body: (
      <>
        <p>
          Pay {b("₹12 Cr")}, pick one rival and one slot, and that rival&apos;s viewers in that slot are {b("cut in half")}. The lost viewers just switch off: nobody gets them,
          including you.
        </p>
        <Bullets
          items={[
            <>One attack per round. You can&apos;t attack yourself.</>,
            <>Everyone sees who attacked whom after the round.</>,
            <>If they aired a Rerun in that slot, your ₹12 Cr is wasted.</>,
            <>If two teams attack the same slot of the same rival, it is still only halved once, and both attackers pay.</>,
          ]}
        />
        <Box className="flex items-center gap-4 p-4">
          <svg viewBox="0 0 16 16" className="size-10 shrink-0 text-onair" aria-hidden>
            <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
            <path d="M8 0v4M8 12v4M0 8h4M12 8h4" stroke="currentColor" strokeWidth="1.4" />
          </svg>
          <p className="text-sm text-ink-200">
            Your rival has 80 viewers at 9 PM (₹80 Cr). You attack that slot for ₹12 Cr and they drop to 40 viewers (₹40 Cr). You cost them ₹40 Cr, but you gain nothing yourself.
          </p>
        </Box>
      </>
    ),
  },
  {
    when: "Step 2 · how the plan works",
    title: "Planning on your phones",
    body: (
      <Bullets
        items={[
          <>Each slot card shows the genres with how many viewers want each, a marketing control (₹0 to ₹40 Cr) and the slot&apos;s show cost. A separate card handles the attack.</>,
          <>The plan {b("saves automatically")} a moment after every change. Any teammate can edit, and changes appear live on everyone&apos;s phone. If two people edit at once, the last save wins.</>,
          <>A bar at the bottom shows &ldquo;Spend ₹X Cr · Cash left ₹Y Cr · Saved ✓&rdquo;. It turns red with the reason if a rule is broken: under 2 real shows, or spending more than your cash. The app never lets you spend money you don&apos;t have.</>,
          <>The countdown at the top turns red in the last 60 seconds. It uses the server&apos;s clock, not your phone&apos;s. The host can add 1 minute, once per round.</>,
          <>Phone dies? Your last save counts, and any teammate can log in on another phone.</>,
          <>{b("No talking to other teams")} during the 8-minute decide step.</>,
        ]}
      />
    ),
  },
  {
    when: "Step 3 · instant",
    title: "Lock",
    body: (
      <p>
        At 0:00 every plan freezes and costs are paid: show costs, marketing and any attack. A team that saved nothing airs Reruns everywhere. Until this moment nobody,
        not even other teams, can see your picks.
      </p>
    ),
  },
  {
    when: "Step 4 · 3 min",
    title: "The reveal",
    body: (
      <p>
        The big screen goes slot by slot, 7 PM to 10 PM. Each genre gets a column showing the channels that aired it, their marketing, the viewers each one won, and a
        marker on anyone who was attacked. Genres nobody aired are greyed out with &ldquo;X viewers switched off&rdquo;. Your phone shows the same reveal.
      </p>
    ),
  },
  {
    when: "Step 5 · 2 min",
    title: "Results",
    body: (
      <>
        <p>For each slot, the app does 4 simple steps:</p>
        <ol className="mt-3 space-y-1.5 text-sm text-ink-300 sm:text-[15px]">
          {[
            <>{b("Viewers who want the genre")} = the slot&apos;s viewers × the genre&apos;s %.</>,
            <>{b("Split")} them between the channels airing it: 1/3 equally, 2/3 by marketing (all equally if nobody spent).</>,
            <>{b("Halve")} your share if you were attacked in that slot.</>,
            <>{b("Profit")} = your viewers (₹1 Cr each) − the slot&apos;s show cost − your marketing.</>,
          ].map((t, i) => (
            <li key={i} className="flex gap-3">
              <span className="display w-5 shrink-0 text-xl text-amber">{i + 1}</span>
              <span>{t}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3">
          Your round profit = your 4 slot profits added up, minus ₹12 Cr if you bought an attack. Viewers are rounded to 1 decimal place, and never add up to more than a
          genre&apos;s total. Each team gets a profit card for every slot, and the leaderboard updates.
        </p>
      </>
    ),
  },
];

const AFTER: Step[] = [
  {
    when: "After Round 3 · 5 min",
    title: "Half-time",
    body: (
      <p>
        A short break while the leaderboard, each team&apos;s profit per round and the attack log go up on the big screen. Nothing else changes. Talking between rounds is fine,
        but promises aren&apos;t binding and no money can move between teams.
      </p>
    ),
  },
  {
    when: "After Round 6",
    title: "The end",
    body: (
      <>
        <p>
          The channel with the {b("most cash after Round 6 wins")}. On a tie, the team with more total viewers across all rounds wins. If that also ties, the team that
          registered first wins. The whole event takes about two hours.
        </p>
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

const NIGHTS: [number, string, GenreCode | null][] = [
  [1, "Season premiere week", null],
  [2, "Election results day", "NEWS"],
  [3, "Cricket World Cup final", "SPORTS"],
  [4, "Reality show finale leaks online", "REALITY"],
  [5, "True crime docuseries goes viral", "CRIME"],
  [6, "Comedy festival weekend", "COMEDY"],
];

const FAIR: [string, string][] = [
  ["Duplicate entries", "Each team has exactly one plan per round, and it autosaves. There's no \"submit again\"."],
  ["Mobbing the leader", "A slot can only be halved once per round. Extra attackers still pay ₹12 Cr."],
  ["Attacking to steal viewers", "Lost viewers switch off. Attacking never gives you viewers."],
  ["Penny marketing", "Marketing is in whole crores, so the minimum is ₹1 Cr. And the equal third means a ₹0 rival still keeps some viewers."],
  ["Zero marketing wipes you out", "1/3 of every shared genre is split equally, so every channel airing it always gets some viewers."],
  ["Rich team buys everything", "Marketing is capped at ₹40 Cr per slot."],
  ["Spending money you don't have", "The app blocks any plan that costs more than your cash."],
  ["Hoarding", "At least 2 real shows every round, waived only under ₹11 Cr."],
  ["Peeking", "Not allowed. Picks stay hidden from everyone until the round locks."],
  ["Deals between teams", "Talking is fine between rounds, but promises aren't binding, no money can move between teams, and there's no talking during the decide step."],
  ["Leaked ratings", "Each night's data stays locked in the app until the host starts the round."],
  ["Phone dies at the deadline", "Every change autosaves and the last saved plan counts. Any teammate can log in elsewhere, and the host can add 1 minute once per round."],
  ["Registering people without asking", "The public Teams page shows who registered each team. Report it to Analytica and an admin removes them."],
  ["Passcode guessing", "Passcodes are at least 6 characters and stored hashed. A team name locks for 10 minutes after 5 wrong attempts."],
  ["Joining the wrong game", "Only one game can be open or running at a time. A code only works while its game is open, and joining closes when Round 1 starts."],
];

// ───────────────────────────── rendering ─────────────────────────────

function Timeline({ steps, start }: { steps: Step[]; start: number }) {
  return (
    <ol className="relative mx-auto max-w-5xl">
      <span className="absolute bottom-0 left-4 top-0 w-px bg-gradient-to-b from-ink-700 via-ink-600 to-ink-800 md:left-1/2" aria-hidden />
      {steps.map((s, i) => {
        const n = start + i;
        const right = n % 2 === 0;
        return (
          <li key={s.title} className="relative mb-10 pl-12 md:mb-14 md:grid md:grid-cols-2 md:gap-14 md:pl-0">
            <span
              className="display absolute left-4 top-6 z-10 grid size-9 -translate-x-1/2 place-items-center rounded-full border border-ink-600 bg-ink-900 text-lg text-amber shadow-[0_0_0_6px_var(--color-ink-950)] md:left-1/2"
              aria-hidden
            >
              {n}
            </span>
            <Reveal from={right ? "right" : "left"} className={cx(right ? "md:col-start-2" : "md:col-start-1")}>
              <article className="panel p-5 sm:p-6">
                <div className="label text-amber">{s.when}</div>
                <h3 className="display mt-1.5 text-4xl">{s.title}</h3>
                <div className="mt-3 text-sm leading-relaxed text-ink-300 sm:text-[15px]">{s.body}</div>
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
        <div className="label text-amber">The game in one minute</div>
        <h2 className="display mt-2 text-[clamp(2.75rem,7vw,5.5rem)]">How the event runs</h2>
        <p className="mx-auto mt-4 max-w-2xl text-ink-300">
          You run a TV channel for 6 nights. Every night you choose a show for each of 4 time slots, decide how much to spend on marketing, and maybe attack a rival. Every
          viewer earns you ₹1 Cr, and airing a show costs more in prime time. It&apos;s The Broadcast from Game of Shadows with one change: you now have to make a profit, not
          just get viewers. A crowded genre can lose you money, while a quiet genre nobody else picks can keep you safe.
        </p>
      </Reveal>
      <div className="mx-auto mt-10 grid max-w-4xl grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["₹200 Cr", "starting cash"],
          ["₹1 Cr", "per viewer, every slot"],
          ["4 slots", "7, 8, 9 and 10 PM"],
          ["6 nights", "most cash wins"],
        ].map(([v, l], i) => (
          <Reveal key={l} from="up" delay={i * 90}>
            <div className="panel p-4 text-center">
              <div className="display text-4xl text-amber">{v}</div>
              <div className="label mt-1">{l}</div>
            </div>
          </Reveal>
        ))}
      </div>
      <p className="mx-auto mt-4 max-w-xl text-center text-sm text-ink-400">Teams of 1 to 3. All money is in ₹ Crore. About two hours on the day.</p>

      <div className="mt-20">
        <Chapter eyebrow="Part 1" title="Before Round 1" sub="Registration happens days before. On the day, you log in, join the game and play a practice round." />
        <Timeline steps={BEFORE} start={1} />
      </div>

      <div className="mt-10">
        <Chapter eyebrow="Part 2 · repeats 6 times" title="Every round" sub="About 15 minutes each: ratings, decide, lock, reveal, results." />
        <Timeline steps={ROUND} start={BEFORE.length + 1} />
      </div>

      {/* Themed nights */}
      <div className="mt-10">
        <Chapter eyebrow="Part 3" title="Six themed nights" sub="Each night, one genre spikes to match the headline. Watch which one, and how many other channels will chase it." />
        <div className="mx-auto grid max-w-4xl gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {NIGHTS.map(([n, h, g], i) => (
            <Reveal key={n} from={i % 2 ? "right" : "left"} delay={(i % 3) * 80}>
              <div className="panel h-full overflow-hidden">
                <div className="h-1.5" style={{ background: g ? GENRES[g].color : "var(--color-ink-600)" }} />
                <div className="p-4">
                  <div className="flex items-baseline justify-between">
                    <span className="display text-4xl text-ink-500">{n}</span>
                    <span className="label">{g ? `${GENRES[g].name} spikes` : "Mixed night"}</span>
                  </div>
                  <div className="mt-1 font-semibold">&ldquo;{h}&rdquo;</div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>

      <div className="mt-20">
        <Chapter eyebrow="Part 4" title="Half-time and the end" />
        <Timeline steps={AFTER} start={BEFORE.length + ROUND.length + 1} />
      </div>

      {/* Worked example */}
      <div className="mt-10">
        <Chapter eyebrow="Putting it together" title="A full worked example" sub="Cricket final night. 8 PM has 240 viewers and a show costs ₹30 Cr. 60% want Sports (144 viewers) and 15% want Comedy (36 viewers)." />
        <Reveal from="up" className="mx-auto max-w-3xl">
          <div className="panel p-5 sm:p-6">
            <Bullets
              items={[
                <>A and B both air Sports. A spends ₹9 Cr on marketing, B spends ₹3 Cr.</>,
                <>C attacks A at 8 PM.</>,
                <>D airs Comedy, and nobody else does.</>,
              ]}
            />
            <Table
              head={["", "A", "B", "D"]}
              align={["l", "r", "r", "r"]}
              rows={[
                ["Equal third (48 viewers, split 2 ways)", "24", "24", "36 (alone, gets all)"],
                ["Marketing part (96 viewers, split 9 : 3)", "72", "24", "—"],
                ["Viewers before attacks", "96", "48", "36"],
                ["After attacks", <span key="a" className="text-onair">halved to 48</span>, "48", "36"],
                ["Money (₹1 Cr per viewer)", "₹48 Cr", "₹48 Cr", "₹36 Cr"],
                ["Show cost (8 PM)", "−₹30 Cr", "−₹30 Cr", "−₹30 Cr"],
                ["Marketing", "−₹9 Cr", "−₹3 Cr", "₹0 Cr"],
                [<b key="p" className="text-paper">Profit in this slot</b>, money(9), money(15), money(6)],
              ]}
            />
            <p className="mt-4 text-sm leading-relaxed text-ink-300 sm:text-[15px]">
              Without the attack, A would have made ₹57 Cr. C paid ₹12 Cr to knock ₹48 Cr off A, and B ended up ahead of A while spending a third as much on marketing.
            </p>
          </div>
        </Reveal>
      </div>

      {/* Fair play */}
      <div className="mt-24">
        <Chapter eyebrow="Fair play" title="Loopholes, closed" sub="Things that went wrong in older games, and how this one stops them." />
        <div className="mx-auto grid max-w-5xl gap-3 md:grid-cols-2">
          {FAIR.map(([t, d], i) => (
            <Reveal key={t} from={i % 2 ? "right" : "left"} delay={(i % 2) * 60}>
              <div className="panel h-full p-4">
                <div className="font-semibold">{t}</div>
                <p className="mt-1 text-sm text-ink-400">{d}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>

      {/* Cheat sheet */}
      <div className="mt-24">
        <Chapter eyebrow="Keep this in mind" title="Cheat sheet" />
        <Reveal from="up" className="mx-auto max-w-3xl">
          <div className="panel rack p-6 sm:p-8">
            <Bullets
              items={[
                <>You start with {b("₹200 Cr")}. The most cash after Round 6 wins.</>,
                <>Each night, pick a show for 7, 8, 9 and 10 PM, with {b("at least 2 real shows")}.</>,
                <>Viewers: 7 PM {cfg["7PM"].viewers}, 8 PM {cfg["8PM"].viewers}, 9 PM {cfg["9PM"].viewers}, 10 PM {cfg["10PM"].viewers}. Every viewer = ₹1 Cr.</>,
                <>A show costs ₹{cfg["7PM"].cost} Cr at 7 PM, ₹{cfg["8PM"].cost} Cr at 8 PM, ₹{cfg["9PM"].cost} Cr at 9 PM and ₹{cfg["10PM"].cost} Cr at 10 PM. Reruns are free but earn nothing.</>,
                <>Alone on a genre = all its viewers. Shared = 1/3 split equally, 2/3 split by marketing spend (all equally if nobody spent).</>,
                <>Marketing: ₹0 to ₹40 Cr per slot. It&apos;s wasted if you&apos;re alone.</>,
                <>Attack: ₹12 Cr, once per round, halves one rival&apos;s slot. Every attack is public.</>,
                <>No talking to other teams while the timer is running.</>,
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
          <Link href="/register" className="key key-primary h-12 px-6 text-base">Register as team leader</Link>
          <a href="#" className="key h-12 px-6 text-base">Back to login</a>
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
  );
}
