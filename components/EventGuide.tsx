import Link from "next/link";
import type { ReactNode } from "react";
import { Reveal } from "./Reveal";
import { ColorBars } from "./ui";
import { cx } from "@/lib/cx";
import { DEFAULT_RULES, FAVOURITE_BONUS, HALFTIME_AFTER, TOTAL_ROUNDS, FAVOURITE_SHARE, GENRES, GENRE_CODES, NORMAL_SHARE, PARTNERS, SLOT_CODES, SLOT_FAVOURITE, SLOT_LABEL, type GenreCode } from "@/lib/constants";

const cfg = DEFAULT_RULES.slot_config;

// ───────────────────────────── small building blocks ─────────────────────────────

function Box({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("mt-5 overflow-x-auto rounded-md border border-ink-700 bg-ink-950/70", className)}>{children}</div>;
}

function Table({ head, rows, note, align }: { head: string[]; rows: ReactNode[][]; note?: ReactNode; align?: ("l" | "r")[] }) {
  return (
    <Box>
      <table className="w-full min-w-[18rem] text-sm sm:min-w-[34rem]">
        <thead>
          <tr className="label border-b border-ink-700">
            {head.map((h, i) => (
              <th key={i} className={cx("px-2 py-2 font-medium sm:whitespace-nowrap sm:px-3", align?.[i] === "r" ? "text-right" : "text-left")}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody className="num">
          {rows.map((r, i) => (
            <tr key={i} className="border-t border-ink-800">
              {r.map((c, j) => (
                <td key={j} className={cx("px-2 py-2 sm:px-3", align?.[j] === "r" ? "text-right sm:whitespace-nowrap" : "text-left", j === 0 && "font-sans text-ink-200")}>{c}</td>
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

const up = (v: number) => <span className="whitespace-nowrap text-up">₹{v}&nbsp;Cr</span>;
const down = (v: number) => <span className="whitespace-nowrap text-down">−₹{Math.abs(v)}&nbsp;Cr</span>;
const money = (v: number) => (v >= 0 ? up(v) : down(v));
const b = (t: ReactNode) => <b className="font-semibold text-paper">{t}</b>;

// ───────────────────────────── the running order ─────────────────────────────

type Step = { when: string; title: string; body: ReactNode };

const BEFORE: Step[] = [
  {
    when: "Before the event",
    title: "Register your team",
    body: (
      <>
        <p>The team leader registers on the laptop you&apos;ll play from. No passwords to remember.</p>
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
    body: <p>Open the site on the same laptop and type the {b("6-character game code")} shown on the big screen. Your team appears on the screen.</p>,
  },
  {
    when: "Warm-up",
    title: "Two practice rounds",
    body: (
      <p>
        Two rounds with practice money to learn the controls. {b("Practice doesn't count:")} the leaderboard won&apos;t change and practice money is wiped. Then everyone starts the real game with {b("₹200 Cr")} in Round 1.
      </p>
    ),
  },
];

const ROUND: Step[] = [
  {
    when: "Every round",
    title: "What's going on tonight",
    body: (
      <>
        <p>
          A few events appear: a big match, breaking news, a viral show. On a {b("normal night")} every genre gets {b("15%")} of a slot&apos;s viewers, and being the slot&apos;s favourite gives a genre an extra {b("+10")} (7 PM News, 8 PM Sports, 9 PM Crime, 10 PM Docu). The events change the numbers from there: a big event can add 20 points. {b("The exact numbers stay hidden until the round locks")}. Watch the times: an event at 9 PM only moves 9 PM. {b("Every viewer you win pays ₹1 Cr.")} Prime time has more viewers, but shows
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
        <p>Spend {b(`₹0 to ₹${DEFAULT_RULES.marketing_cap} Cr per slot`)} to win a bigger share of a genre you&apos;re sharing.</p>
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
    when: `After Round ${HALFTIME_AFTER}`,
    title: "Half-time",
    body: <p>A short break with the leaderboard on screen. Then seven more rounds.</p>,
  },
  {
    when: `After Round ${TOTAL_ROUNDS}`,
    title: "Most cash wins",
    body: (
      <>
        <p>The channel with the most cash after Round {TOTAL_ROUNDS} wins. On a tie, more total viewers wins.</p>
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

/** Worked numbers for the presenter to walk through on screen. */
const DEMOS: { title: string; lead: ReactNode; body: ReactNode }[] = [
  {
    title: "A quiet slot",
    lead: <>7 PM has 120 viewers. 40% want News, so {b("48 viewers")} want News. The show costs ₹8 Cr.</>,
    body: (
      <Table
        head={["What happens", "Viewers", "Profit"]}
        align={["l", "r", "r"]}
        rows={[
          ["You're the only News channel", "48", <>48 − 8 = {up(40)}</>],
          ["Nobody airs News", "0", "48 viewers switch off"],
        ]}
      />
    ),
  },
  {
    title: "A crowded slot",
    lead: <>9 PM has 180 viewers. 60% want Crime Drama ({b("108")}), 20% want Comedy (36). The show costs ₹20 Cr. Nobody markets.</>,
    body: (
      <Table
        head={["Channels on Crime Drama", "Your viewers", "Your profit"]}
        align={["l", "r", "r"]}
        rows={[
          ["Just you", "108", up(88)],
          ["You + 1 rival", "108 ÷ 2 = 54", up(34)],
          ["You + 3 rivals", "108 ÷ 4 = 27", up(7)],
          ["You + 8 rivals", "108 ÷ 9 = 12", down(-8)],
          ["Comedy instead, alone", "36", up(16)],
        ]}
        note="The popular genre only pays if few channels pick it."
      />
    ),
  },
  {
    title: "A marketing duel",
    lead: (
      <>
        8 PM, 144 viewers want Crime Drama, show costs ₹30 Cr. You and one rival air it. {b("⅓ (48) splits equally")}, 24 each.{" "}
        {b("⅔ (96) splits by marketing")}.
      </>
    ),
    body: (
      <Table
        head={["Marketing", "Your viewers", "Rival's", "Your profit", "Rival's"]}
        align={["l", "r", "r", "r", "r"]}
        rows={[
          ["You ₹9, rival ₹3", "96", "48", up(57), up(15)],
          ["You ₹9, rival ₹0", "120", "24", up(81), down(-6)],
          ["Both ₹0", "72", "72", up(42), up(42)],
          ["Both ₹9", "72", "72", up(33), up(33)],
        ]}
        note="₹9 vs ₹3: you get 24 + ¾ of 96 = 96 viewers, your rival 24 + ¼ of 96 = 48. Outspend to win; match each other and you both just lose the marketing money."
      />
    ),
  },
  {
    title: "An attack",
    lead: <>Your rival has 80 viewers at 9 PM. You pay {b("₹12 Cr")} to attack that slot.</>,
    body: (
      <Table
        head={["", "Rival", "You"]}
        align={["l", "r", "r"]}
        rows={[
          ["Rival's viewers", <>80 → <span className="text-onair">40</span></>, "—"],
          ["Money", down(-40), down(-12)],
        ]}
        note="The lost viewers switch off. You don't get them. If they aired a Rerun there, your ₹12 Cr is wasted."
      />
    ),
  },
];


// ───────────────────────────── how viewers choose ─────────────────────────────

/** Example only (not real game data): 8 PM on a normal night vs. a night with big Reality news. */
const EX_NEWS = "Superstar wedding streamed live tonight";
const EX_BEFORE: Record<GenreCode, number> = { CRIME: 15, REALITY: 15, NEWS: 15, COMEDY: 15, SPORTS: 25, DOCU: 15 };
const EX_AFTER: Record<GenreCode, number> = { CRIME: 10, REALITY: 35, NEWS: 10, COMEDY: 10, SPORTS: 25, DOCU: 10 };

function Bars({ data, label }: { data: Record<GenreCode, number>; label: string }) {
  return (
    <div className="min-w-0">
      <div className="label mb-2">{label}</div>
      <ul className="space-y-1.5">
        {GENRE_CODES.map((g) => (
          <li key={g} className="grid grid-cols-[4.5rem_1fr_2.5rem] items-center gap-2 text-xs sm:text-sm">
            <span className="truncate text-ink-300">{GENRES[g].short}</span>
            <span className="h-2.5 overflow-hidden rounded-[2px] bg-ink-800">
              <span className="block h-full rounded-[2px]" style={{ width: `${data[g] * 2}%`, background: GENRES[g].color }} />
            </span>
            <span className="num text-right text-ink-200">{data[g]}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function HowViewersChoose() {
  const v = cfg["8PM"].viewers;
  return (
    <div className="mx-auto grid max-w-4xl gap-3">
      <Reveal from="left" className="min-w-0">
        <article className="panel min-w-0 p-5 sm:p-6">
          <div className="label text-amber">Step 1 · remember this</div>
          <h3 className="display mt-1 text-3xl">A normal night</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-300">
            On a normal night {b(`every genre gets ${NORMAL_SHARE}%`)} of a slot&apos;s viewers. Each slot also has a {b("favourite genre")} that gets an extra {b(`+${FAVOURITE_BONUS}`)}, so {FAVOURITE_SHARE}% in total. This is your starting guess every round.
          </p>
          <Table
            head={["Slot", "Viewers", "Show cost", `Favourite (${NORMAL_SHARE} + ${FAVOURITE_BONUS} = ${FAVOURITE_SHARE}%)`, `Others (${NORMAL_SHARE}% each)`]}
            align={["l", "r", "r", "l", "r"]}
            rows={SLOT_CODES.map((s) => [
              SLOT_LABEL[s],
              cfg[s].viewers,
              `₹${cfg[s].cost} Cr`,
              <span key="f" className="inline-flex items-center gap-2 font-sans">
                <span className="size-2.5 rounded-[2px]" style={{ background: GENRES[SLOT_FAVOURITE[s]].color }} />
                {GENRES[SLOT_FAVOURITE[s]].name} · {Math.round((cfg[s].viewers * FAVOURITE_SHARE) / 100)} viewers
              </span>,
              `${Math.round((cfg[s].viewers * NORMAL_SHARE) / 100)} viewers`,
            ])}
            note="The favourites are also shown on your screen during every round."
          />
        </article>
      </Reveal>

      <Reveal from="right" className="min-w-0">
        <article className="panel min-w-0 p-5 sm:p-6">
          <div className="label text-amber">Step 2 · read the news</div>
          <h3 className="display mt-1 text-3xl">Tonight&apos;s news moves the numbers</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-300">
            Each round opens with a newspaper: {b("1 or 2 stories")}. The news is honest: if it points at a genre, that genre really gains. A big story can add about {b("+20 points")} to its genre, and the other genres
            lose a little to make room. A story that names a time (&ldquo;from 8 PM&rdquo;) only changes those slots.
          </p>
          <div className="mt-4 rounded-md bg-[#f2ebd9] px-4 py-3 text-[#1c1812]" style={{ fontFamily: 'Georgia, "Times New Roman", serif' }}>
            <div className="text-[10px] uppercase tracking-[0.18em] text-[#6b6150]">Example · not from the game</div>
            <div className="mt-1 text-xl font-bold">{EX_NEWS}</div>
          </div>
          <div className="mt-4 grid gap-5 sm:grid-cols-2">
            <Bars data={EX_BEFORE} label={`8 PM · normal night`} />
            <Bars data={EX_AFTER} label={`8 PM · with that news`} />
          </div>
          <Example>
            Reality goes from {NORMAL_SHARE}% to 35%: {b(`${Math.round((v * 35) / 100)} of ${v} viewers`)} instead of {Math.round((v * NORMAL_SHARE) / 100)}. Sports, the 8 PM favourite, still holds{" "}
            {FAVOURITE_SHARE}%. So Reality is the big prize, but expect rivals to see it too. Sports alone may pay better than Reality shared four ways.
          </Example>
        </article>
      </Reveal>

      <Reveal from="left" className="min-w-0">
        <article className="panel min-w-0 p-5 sm:p-6">
          <div className="label text-amber">Step 3 · learn as you go</div>
          <h3 className="display mt-1 text-3xl">Check the last nights</h3>
          <p className="mt-2 text-sm leading-relaxed text-ink-300">
            The real shares are hidden while you decide and shown at the top of the reveal. While you choose, your screen shows the {b("last 3 nights")}: their news and the real shares. Use them to see how
            strongly a story moves viewers.
          </p>
        </article>
      </Reveal>
    </div>
  );
}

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
          Each night, choose what to air in 4 time slots. Win viewers, earn money, avoid crowded genres. Most cash after {TOTAL_ROUNDS} nights wins.
        </p>
      </Reveal>
      <div className="mx-auto mt-10 grid max-w-4xl grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["₹200 Cr", "to start"],
          ["₹1 Cr", "per viewer"],
          ["3 min", "to decide"],
          [`${TOTAL_ROUNDS} nights`, "most cash wins"],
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
        <Chapter eyebrow="Part 2" title="Every round" sub={`About 10 minutes, ${TOTAL_ROUNDS} times (after 2 practice rounds).`} />
        <Timeline steps={ROUND} start={BEFORE.length + 1} />
      </div>

      <div className="mt-10">
        <Chapter eyebrow="Reading the night" title="How viewers choose" sub="Two things to know: the slot favourites, and how the news moves them." />
        <HowViewersChoose />
      </div>

      <div className="mt-16">
        <Chapter eyebrow="Part 3" title="The finish" />
        <Timeline steps={AFTER} start={BEFORE.length + ROUND.length + 1} />
      </div>

      {/* How the money works: presenter walkthrough */}
      <div className="mt-16">
        <Chapter eyebrow="For the walkthrough" title="How the money works" sub="Real numbers to talk through before the practice rounds." />
        <div className="mx-auto grid max-w-4xl gap-3">
          {DEMOS.map((d, i) => (
            <Reveal key={d.title} from={i % 2 ? "right" : "left"} className="min-w-0">
              <article className="panel h-full min-w-0 p-5">
                <div className="label text-amber">Demo {i + 1}</div>
                <h3 className="display mt-1 text-3xl">{d.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-300">{d.lead}</p>
                {d.body}
              </article>
            </Reveal>
          ))}
        </div>

        <Reveal from="up" className="mx-auto mt-3 min-w-0 max-w-4xl">
          <article className="panel min-w-0 p-5 sm:p-6">
            <div className="label text-amber">Putting it together</div>
            <h3 className="display mt-1 text-3xl">One slot, four teams</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-300">
              8 PM: 240 viewers, show costs ₹30 Cr. 60% want Sports (144), 15% want Comedy (36). A and B both air Sports, A markets ₹9 Cr, B ₹3 Cr. C attacks
              A. D airs Comedy alone.
            </p>
            <Table
              head={["", "A", "B", "D"]}
              align={["l", "r", "r", "r"]}
              rows={[
                ["Equal third (48, split 2 ways)", "24", "24", "36 (alone)"],
                ["Marketing part (96, split 9 : 3)", "72", "24", "—"],
                ["Before the attack", "96", "48", "36"],
                ["After the attack", <span key="a" className="text-onair">48</span>, "48", "36"],
                ["Show cost + marketing", "−39", "−33", "−30"],
                [<b key="p" className="text-paper">Profit</b>, money(9), money(15), money(6)],
              ]}
              note="Without the attack, A makes ₹57 Cr. C spent ₹12 Cr to knock ₹48 Cr off A, and B finished ahead while spending a third as much."
            />
          </article>
        </Reveal>

        <Reveal from="up" className="mx-auto mt-3 max-w-4xl">
          <div className="panel p-5 sm:p-6">
            <div className="label text-amber">Every slot, every round</div>
            <ol className="mt-3 grid gap-3 text-sm text-ink-300 sm:grid-cols-4">
              {[
                ["Want", "slot viewers × genre %"],
                ["Split", "⅓ equal, ⅔ by marketing"],
                ["Attack", "halve it if you were hit"],
                ["Profit", "viewers − show cost − marketing"],
              ].map(([t, d], i) => (
                <li key={t} className="flex gap-3">
                  <span className="display text-2xl text-amber">{i + 1}</span>
                  <span>
                    <b className="block font-semibold text-paper">{t}</b>
                    {d}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </Reveal>
      </div>

      {/* Tips */}
      <div className="mt-16">
        <Chapter eyebrow="Before you play" title="Quick tips" />
        <div className="mx-auto grid max-w-4xl gap-3 sm:grid-cols-2">
          {[
            ["Avoid the crowd", "The most popular genre is only good if few teams pick it. A quieter genre all to yourself often pays more."],
            ["Cheap slots are safe", `7 PM and 10 PM cost just ₹${cfg["7PM"].cost} and ₹${cfg["10PM"].cost} Cr. Even a small audience there is profit.`],
            ["Don't market alone", "Marketing only matters on a genre you share. If you're alone, it's money thrown away."],
            ["Read the times", "An event that names a time only changes that slot. The other slots may want something else entirely."],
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
                <>Normal night: every genre 15%, the slot&apos;s favourite gets +10 (7 News · 8 Sports · 9 Crime · 10 Docu). The events change it from there; real shares shown after the lock.</>,
                <>Pick a show for each slot, with {b("at least 2 real shows")}. Reruns are free but earn nothing.</>,
                <>Shows cost ₹{cfg["7PM"].cost} / ₹{cfg["8PM"].cost} / ₹{cfg["9PM"].cost} / ₹{cfg["10PM"].cost} Cr at 7 / 8 / 9 / 10 PM.</>,
                <>Alone on a genre = all its viewers. Shared = split, mostly by marketing.</>,
                <>Marketing: ₹0 to ₹{DEFAULT_RULES.marketing_cap} Cr per slot. Attack: ₹12 Cr, halves one rival&apos;s slot, once a round.</>,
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
