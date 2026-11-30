"use client";

import { FAVOURITE_SHARE, GENRES, GENRE_CODES, NORMAL_SHARE, SLOT_CODES, SLOT_FAVOURITE, SLOT_LABEL, type GenreCode, type Ratings, type Rules } from "@/lib/constants";
import type { RevealSlot, StandingRow } from "@/lib/game";
import { Channel, CountUp, Money, cx, fmt } from "./ui";

// ───────────────────────────── ratings ─────────────────────────────

export function RatingsGrid({ ratings, rules, spike, size = "md" }: { ratings: Ratings; rules: Rules; spike: GenreCode | null; size?: "md" | "xl" }) {
  const xl = size === "xl";
  return (
    <div className={cx("grid gap-3", xl ? "sm:grid-cols-2 2xl:grid-cols-4 lg:gap-5" : "md:grid-cols-2")}>
      {SLOT_CODES.map((s, si) => {
        const cfg = rules.slot_config[s];
        const max = Math.max(...GENRE_CODES.map((g) => ratings[s][g]));
        return (
          <div key={s} className="panel animate-rise overflow-hidden" style={{ animationDelay: `${si * 70}ms` }}>
            <div className="flex items-baseline justify-between border-b border-ink-700/70 px-4 py-2.5">
              <span className={cx("display", xl ? "text-4xl lg:text-5xl" : "text-3xl")}>{SLOT_LABEL[s]}</span>
              <span className={cx("label text-right", xl && "text-sm")}>
                {cfg.viewers} viewers · show ₹{cfg.cost} Cr
              </span>
            </div>
            <ul className={cx("space-y-2 p-4", xl && "space-y-3.5")}>
              {GENRE_CODES.map((g, gi) => {
                const pct = ratings[s][g];
                const want = (cfg.viewers * pct) / 100;
                const hot = spike === g || (pct === max && pct > 0);
                return (
                  <li key={g} className={cx("grid items-center gap-x-3", xl ? "grid-cols-[7rem_1fr_6rem] lg:grid-cols-[9rem_1fr_7rem]" : "grid-cols-[5.5rem_1fr_5rem] sm:grid-cols-[6.5rem_1fr_5.5rem]")}>
                    <span className={cx("flex items-center gap-2 truncate", xl ? "text-base lg:text-xl" : "text-sm", pct === 0 && "text-ink-500")}>
                      <span className="size-2.5 shrink-0 rounded-[2px]" style={{ background: GENRES[g].color }} />
                      {xl ? GENRES[g].name : GENRES[g].short}
                    </span>
                    <span className={cx("relative overflow-hidden rounded-[3px] bg-ink-800", xl ? "h-5" : "h-3")}>
                      <span
                        className="absolute inset-y-0 left-0 origin-left animate-bar rounded-[3px]"
                        style={{ width: `${pct}%`, background: GENRES[g].color, opacity: hot ? 1 : 0.55, animationDelay: `${si * 70 + gi * 40}ms` }}
                      />
                    </span>
                    <span className={cx("num text-right", xl ? "text-base lg:text-xl" : "text-xs sm:text-sm", hot ? "text-paper" : "text-ink-300")}>
                      {pct}% <span className="text-ink-500">· {fmt(want)}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

/** Tonight's real genre shares, compact (slots × genres). Shown once the round is revealed. */
export function SharesTable({ ratings, size = "md", current }: { ratings: Ratings; size?: "md" | "xl"; current?: number }) {
  const xl = size === "xl";
  return (
    <div className="panel overflow-x-auto">
      <div className={cx("flex items-baseline justify-between border-b border-ink-700/70", xl ? "px-5 py-3" : "px-3 py-2")}>
        <span className={cx("label text-amber", xl && "text-base")}>Tonight&apos;s real shares</span>
        <span className={cx("label", xl && "text-sm")}>normal night: 15% · favourite 25%</span>
      </div>
      <table className={cx("w-full text-center", xl ? "text-xl lg:text-2xl" : "text-xs sm:text-sm")}>
        <thead>
          <tr className="text-ink-400">
            <th className={cx("text-left font-medium", xl ? "px-5 py-2" : "px-3 py-1.5")}></th>
            {GENRE_CODES.map((g) => (
              <th key={g} className={cx("font-medium", xl ? "px-2 py-2" : "px-1 py-1.5")}>
                <span className="inline-flex items-center gap-1.5">
                  <span className={cx("shrink-0 rounded-[2px]", xl ? "size-3" : "size-2")} style={{ background: GENRES[g].color }} />
                  {GENRES[g].short}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {SLOT_CODES.map((s, si) => {
            const max = Math.max(...GENRE_CODES.map((g) => ratings[s][g]));
            return (
              <tr key={s} className={cx("border-t border-ink-700/50", current === si && "bg-amber/10")}>
                <td className={cx("num whitespace-nowrap text-left text-ink-300", xl ? "px-5 py-2" : "px-3 py-1.5")}>{SLOT_LABEL[s]}</td>
                {GENRE_CODES.map((g) => (
                  <td key={g} className={cx("num", xl ? "px-2 py-2" : "px-1 py-1.5", ratings[s][g] === max ? "font-bold text-paper" : "text-ink-400")}>
                    {ratings[s][g]}%
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ───────────────────────────── reveal ─────────────────────────────

function Crosshair({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" className={cx("inline-block size-3.5", className)} aria-label="attacked" role="img">
      <circle cx="8" cy="8" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M8 0v4M8 12v4M0 8h4M12 8h4" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function RevealSlotBoard({ slot, size = "md", highlightTeam }: { slot: RevealSlot; size?: "md" | "xl"; highlightTeam?: string }) {
  const xl = size === "xl";
  const lost = slot.genres.filter((g) => g.switchedOff).reduce((a, g) => a + g.want, 0);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className={cx("display", xl ? "text-5xl lg:text-7xl" : "text-4xl")}>{SLOT_LABEL[slot.slot]}</h3>
        <span className={cx("label", xl && "text-base")}>
          {slot.viewers} viewers · show ₹{slot.cost} Cr · <span className="text-ink-300">{fmt(lost)} switched off</span>
        </span>
      </div>
      <div className={cx("grid gap-2", xl ? "grid-cols-2 md:grid-cols-3 2xl:grid-cols-6 lg:gap-4" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3")}>
        {slot.genres.map((g, gi) => (
          <div
            key={g.genre}
            className={cx("panel animate-rise overflow-hidden", g.switchedOff && "opacity-45 saturate-0")}
            style={{ animationDelay: `${gi * 90}ms` }}
          >
            <div className="h-1" style={{ background: GENRES[g.genre].color }} />
            <div className={cx("px-3 pt-2.5", xl ? "block" : "flex items-baseline justify-between gap-2")}>
              <div className={cx("font-semibold leading-tight", xl ? "text-lg lg:text-2xl" : "truncate text-base")}>{GENRES[g.genre].name}</div>
              <div className={cx("num shrink-0 text-ink-400", xl ? "mt-0.5 text-sm lg:text-base" : "text-xs")}>
                {g.pct}% · {fmt(g.want)} want
              </div>
            </div>
            <div className="space-y-2 p-3">
              {g.switchedOff ? (
                <p className={cx("text-ink-400", xl ? "text-lg" : "text-sm")}>{fmt(g.want)} viewers switched off</p>
              ) : (
                g.teams.map((t, ti) => (
                  <div key={t.teamId} className={cx("rounded-md p-2", t.teamId === highlightTeam ? "bg-amber/10 ring-1 ring-amber/50" : "bg-ink-800/60")}>
                    <div className="flex items-center justify-between gap-2">
                      <span className={cx("flex min-w-0 items-center gap-1.5", xl ? "text-xl" : "text-sm")}>
                        <Channel n={t.channel} />
                        <span className="truncate">{t.name}</span>
                        {t.attacked ? <Crosshair className="shrink-0 text-onair" /> : null}
                      </span>
                      <span className={cx("num font-semibold", xl ? "text-2xl" : "text-sm")}>{fmt(t.viewers)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-700">
                      <div
                        className="h-full origin-left animate-bar rounded-full"
                        style={{ width: `${g.want ? (t.viewers / g.want) * 100 : 0}%`, background: GENRES[g.genre].color, animationDelay: `${gi * 90 + ti * 60 + 200}ms` }}
                      />
                    </div>
                    <div className={cx("mt-1 flex justify-between text-ink-400", xl ? "text-sm" : "text-[11px]")}>
                      <span className="num">mkt ₹{t.marketing}{t.attacked ? ` · halved from ${fmt(t.before)}` : ""}</span>
                      <Money value={t.profit} sign />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ))}
      </div>
      {slot.attacks.length || slot.reruns.length ? (
        <div className={cx("flex flex-wrap gap-x-6 gap-y-1 text-ink-300", xl ? "text-lg" : "text-sm")}>
          {slot.attacks.map((a, i) => (
            <span key={i} className="flex items-center gap-1.5">
              <Crosshair className="text-onair" />
              <b className="font-semibold text-paper">{a.attacker}</b> attacked <b className="font-semibold text-paper">{a.target}</b>
            </span>
          ))}
          {slot.reruns.length ? <span className="text-ink-400">Reruns: {slot.reruns.join(", ")}</span> : null}
        </div>
      ) : null}
    </div>
  );
}

// ───────────────────────────── leaderboard ─────────────────────────────

export function Leaderboard({ rows, highlightTeam, size = "md", limit }: { rows: StandingRow[]; highlightTeam?: string; size?: "md" | "xl"; limit?: number }) {
  const xl = size === "xl";
  const list = limit ? rows.slice(0, limit) : rows;
  const top = Math.max(1, ...rows.map((r) => r.cash));
  return (
    <ol className="space-y-1.5">
      {list.map((r, i) => (
        <li
          key={r.teamId}
          className={cx(
            "relative grid animate-rise items-center gap-3 overflow-hidden rounded-md border px-3",
            xl ? "grid-cols-[2.5rem_1fr_auto] py-2.5 md:grid-cols-[4rem_1fr_12rem_9rem] md:py-3" : "grid-cols-[2rem_1fr_auto] py-2.5 sm:grid-cols-[2.5rem_1fr_auto_5.5rem]",
            r.teamId === highlightTeam ? "border-amber/60 bg-amber/10" : "border-ink-700 bg-ink-850",
            !r.isActive && "opacity-50",
          )}
          style={{ animationDelay: `${i * 45}ms` }}
        >
          <span
            className="pointer-events-none absolute inset-y-0 left-0 origin-left animate-bar bg-gradient-to-r from-amber/[0.07] to-transparent"
            style={{ width: `${Math.max(0, (r.cash / top) * 100)}%`, animationDelay: `${i * 45 + 150}ms` }}
          />
          <span className={cx("display relative", xl ? "text-3xl md:text-5xl" : "text-2xl", r.rank === 1 ? "text-amber" : "text-ink-300")}>{r.rank}</span>
          <span className={cx("relative flex min-w-0 items-center gap-2", xl ? "text-xl md:text-3xl" : "")}>
            <Channel n={r.channel} className={xl ? "text-sm leading-6" : ""} />
            <span className="truncate font-semibold">{r.name}</span>
          </span>
          <span className={cx("relative text-right font-semibold", xl ? "text-2xl md:text-4xl" : "text-base sm:text-lg")}>
            <CountUp value={r.cash} render={(v) => <Money value={v} />} />
          </span>
          <span className={cx("relative text-right", xl ? "hidden text-2xl md:block" : "hidden text-sm sm:block")}>
            <Money value={r.change} sign />
          </span>
        </li>
      ))}
    </ol>
  );
}

export function Podium({ rows }: { rows: StandingRow[] }) {
  const [first, second, third] = rows;
  const col = (r: StandingRow | undefined, h: string, place: number, delay: number) =>
    r ? (
      <div className="flex flex-col items-center gap-3" style={{ animation: `rise .7s ${delay}ms both` }}>
        <div className="text-center">
          <div className="display max-w-28 truncate text-2xl sm:max-w-48 sm:text-4xl lg:max-w-80 lg:text-6xl">{r.name}</div>
          <div className="mt-1 text-base sm:text-2xl lg:text-4xl"><Money value={r.cash} /></div>
        </div>
        <div className={cx("flex w-24 items-start justify-center rounded-t-md border border-b-0 border-ink-600 pt-4 sm:w-40 lg:w-64", h, place === 1 ? "bg-gradient-to-b from-amber/30 to-ink-850" : "bg-gradient-to-b from-ink-700 to-ink-850")}>
          <span className={cx("display text-5xl sm:text-7xl lg:text-9xl", place === 1 ? "text-amber" : "text-ink-300")}>{place}</span>
        </div>
      </div>
    ) : null;
  return (
    <div className="flex items-end justify-center gap-2 sm:gap-3 lg:gap-6">
      {col(second, "h-28 sm:h-40 lg:h-56", 2, 400)}
      {col(first, "h-40 sm:h-56 lg:h-80", 1, 900)}
      {col(third, "h-20 sm:h-28 lg:h-40", 3, 100)}
    </div>
  );
}

export function AttackLog({ attacks, size = "md" }: { attacks: { round: number; attacker: string; target: string; slot: string }[]; size?: "md" | "xl" }) {
  if (!attacks.length) return <p className={cx("text-ink-400", size === "xl" ? "text-lg" : "text-sm")}>No attacks yet.</p>;
  return (
    <ul className={cx("space-y-1.5", size === "xl" ? "text-xl" : "text-sm")}>
      {attacks.map((a, i) => (
        <li key={i} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="num w-8 text-ink-500">R{a.round}</span>
          <Crosshair className="text-onair" />
          <span><b className="font-semibold">{a.attacker}</b> <span className="text-ink-400">→</span> <b className="font-semibold">{a.target}</b></span>
          <span className="num ml-auto text-ink-400">{SLOT_LABEL[a.slot as keyof typeof SLOT_LABEL] ?? a.slot}</span>
        </li>
      ))}
    </ul>
  );
}

// ───────────────────────────── what's going on ─────────────────────────────

/** The round's events. The genre shares behind them stay hidden until the reveal. */
export function WhatsGoingOn({ events, size = "md", compact }: { events: string[]; size?: "md" | "xl"; compact?: boolean }) {
  const xl = size === "xl";
  if (!events.length) return null;
  return (
    <div className={cx("overflow-hidden rounded-lg border border-ink-700 bg-ink-900", xl && "rounded-xl")}>
      <div className={cx("flex items-center gap-3 bg-onair px-4 py-2 text-white", xl && "px-6 py-3")}>
        <span className={cx("size-2 animate-pulse rounded-full bg-white", xl && "size-3")} />
        <span className={cx("display", xl ? "text-4xl" : compact ? "text-lg" : "text-2xl")}>What&apos;s going on tonight</span>
      </div>
      <ol className={cx("divide-y divide-ink-700/70", xl && "divide-ink-700")}>
        {events.map((e, i) => (
          <li
            key={i}
            className={cx("flex animate-rise items-start gap-4", xl ? "px-6 py-5" : compact ? "px-4 py-2" : "px-4 py-3.5")}
            style={{ animationDelay: `${i * 180}ms` }}
          >
            <span className={cx("display shrink-0 text-amber", xl ? "w-12 text-6xl" : compact ? "w-5 text-xl" : "w-7 text-3xl")}>{i + 1}</span>
            <span className={cx("font-semibold leading-snug text-paper", xl ? "text-4xl" : compact ? "text-sm" : "text-lg")}>{e}</span>
          </li>
        ))}
      </ol>
      <NormalNight size={size} compact={compact} />
    </div>
  );
}

/** The public baseline players estimate from: tonight's events push genres up or down from here. */
export function NormalNight({ size = "md", compact }: { size?: "md" | "xl"; compact?: boolean }) {
  const xl = size === "xl";
  return (
    <div className={cx("border-t border-ink-700 bg-ink-850", xl ? "px-6 py-4" : compact ? "px-4 py-2" : "px-4 py-3")}>
      <div className={cx("text-ink-300", xl ? "text-2xl" : compact ? "text-xs" : "text-sm")}>
        <span className="font-semibold text-paper">Normal night:</span> every genre {NORMAL_SHARE}%, each slot&apos;s favourite {FAVOURITE_SHARE}%.
        {compact ? null : <> Tonight&apos;s events push genres up or down from here.</>}
      </div>
      <div className={cx("mt-1.5 flex flex-wrap gap-x-4 gap-y-1", xl ? "text-2xl" : compact ? "text-xs" : "text-sm")}>
        {SLOT_CODES.map((s) => (
          <span key={s} className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="num text-ink-400">{SLOT_LABEL[s]}</span>
            <span className={cx("rounded-[2px]", xl ? "size-3" : "size-2")} style={{ background: GENRES[SLOT_FAVOURITE[s]].color }} />
            <span className="text-paper">{GENRES[SLOT_FAVOURITE[s]].short}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
