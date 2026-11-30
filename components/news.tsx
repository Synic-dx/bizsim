"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { FAVOURITE_BONUS, GENRES, NORMAL_SHARE, SLOT_CODES, SLOT_FAVOURITE, SLOT_LABEL, isPractice, practiceNo, roundName } from "@/lib/constants";
import type { PastNight } from "@/lib/view";
import { SharesTable } from "./game";
import { cx } from "./ui";

type Size = "md" | "xl";
const SERIF = { fontFamily: 'Georgia, "Times New Roman", Times, serif' };

function roundTitle(n: number | null | undefined) {
  return n === null || n === undefined ? "Tonight's edition" : isPractice(n) ? `Practice ${practiceNo(n)} edition` : `Round ${n} edition`;
}

/** The newspaper page. `typed` (chars shown so far) is used by the intro's type-in animation. */
function Paper({ events, roundNo, size = "md", compact, typed }: { events: string[]; roundNo?: number | null; size?: Size; compact?: boolean; typed?: number }) {
  const xl = size === "xl";
  let left = typed ?? Infinity;
  let caretShown = false;
  const shown = events.map((e) => {
    const t = e.slice(0, Math.max(0, left));
    const typing = !caretShown && typed !== undefined && left < e.length;
    if (typing) caretShown = true;
    left -= e.length;
    return { t, typing };
  });
  const [lead, ...rest] = shown;
  return (
    <div className={cx("overflow-hidden rounded-md bg-[#f2ebd9] text-[#1c1812] shadow-[0_12px_40px_-12px_rgba(0,0,0,.7)]", xl && "rounded-lg")} style={SERIF}>
      <div className={cx(xl ? "px-8 pt-5" : compact ? "px-3 pt-2" : "px-4 pt-3")}>
        <div className={cx("flex justify-between uppercase tracking-[0.18em] text-[#6b6150]", xl ? "text-base" : "text-[9px] sm:text-[10px]")}>
          <span>{roundTitle(roundNo)}</span>
          <span>Evening news</span>
        </div>
        <div className={cx("mt-1 border-y-[3px] border-double border-[#1c1812] text-center font-black uppercase leading-none tracking-tight", xl ? "py-3 text-7xl" : compact ? "py-1 text-xl" : "py-2 text-3xl sm:text-4xl")}>
          What&apos;s Going On
        </div>
      </div>
      <div className={cx(xl ? "px-8 pb-7 pt-5" : compact ? "px-3 pb-3 pt-2" : "px-4 pb-4 pt-3")}>
        {lead ? (
          <h3 className={cx("font-bold leading-tight", xl ? "text-5xl" : compact ? "text-base" : "text-2xl sm:text-[1.7rem]")}>
            {lead.t}
            {lead.typing ? <Caret /> : null}
          </h3>
        ) : null}
        {rest.length ? (
          <div className={cx("grid border-t border-[#1c1812]/30", rest.length > 1 && "sm:grid-cols-2", xl ? "mt-5 gap-6 pt-5" : compact ? "mt-2 gap-2 pt-2" : "mt-3 gap-3 pt-3")}>
            {rest.map((r, i) => (
              <p key={i} className={cx("font-semibold leading-snug", xl ? "text-3xl" : compact ? "text-sm" : "text-lg", i > 0 && "sm:border-l sm:border-[#1c1812]/30 sm:pl-3")}>
                {r.t}
                {r.typing ? <Caret /> : null}
              </p>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Caret() {
  return <span className="ml-0.5 inline-block h-[0.9em] w-[0.08em] translate-y-[0.1em] animate-blink bg-[#1c1812]" />;
}

/** "What's going on" as a newspaper. Give it an `id` so the intro animation can fly into it. */
export function WhatsGoingOn({ events, roundNo, size = "md", compact, id }: { events: string[]; roundNo?: number | null; size?: Size; compact?: boolean; id?: string }) {
  if (!events.length) return null;
  return (
    <div id={id}>
      <Paper events={events} roundNo={roundNo} size={size} compact={compact} />
    </div>
  );
}

/** Each slot's favourite genre: the baseline players estimate from. */
export function Favourites({ size = "md", note = true }: { size?: Size; note?: boolean }) {
  const xl = size === "xl";
  return (
    <div className={cx("rounded-md border border-ink-700 bg-ink-900", xl ? "px-6 py-4" : "px-3 py-2.5")}>
      <div className={cx("flex flex-wrap items-center gap-x-4 gap-y-1.5", xl ? "text-2xl" : "text-sm")}>
        <span className="label text-amber">Favourites</span>
        {SLOT_CODES.map((s) => (
          <span key={s} className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="num text-ink-400">{SLOT_LABEL[s]}</span>
            <span className={cx("rounded-[2px]", xl ? "size-3" : "size-2")} style={{ background: GENRES[SLOT_FAVOURITE[s]].color }} />
            <span className="font-semibold text-paper">{GENRES[SLOT_FAVOURITE[s]].short}</span>
          </span>
        ))}
      </div>
      {note ? (
        <p className={cx("mt-1 text-ink-400", xl ? "text-lg" : "text-xs")}>
          Normal night: every genre gets {NORMAL_SHARE}%, the slot&apos;s favourite gets +{FAVOURITE_BONUS}. Tonight&apos;s news changes the numbers from there.
        </p>
      ) : null}
    </div>
  );
}

/**
 * When a new round starts: the newspaper fades in at the centre of the screen and types itself out,
 * then shrinks into the newspaper box on the page (the element with id `targetId`). Shown once per
 * round per browser; tap to skip.
 */
export function NewsIntro({ events, roundNo, storageKey, targetId, size = "md" }: { events: string[]; roundNo: number | null; storageKey: string; targetId: string; size?: Size }) {
  const [stage, setStage] = useState<"off" | "typing" | "hold" | "fly">("off");
  const [typed, setTyped] = useState(0);
  const card = useRef<HTMLDivElement>(null);
  const total = events.reduce((a, e) => a + e.length, 0);

  // start once per round
  useEffect(() => {
    if (!events.length) return;
    try {
      if (sessionStorage.getItem(storageKey)) return;
      sessionStorage.setItem(storageKey, "1");
    } catch {}
    setTyped(0);
    setStage("typing");
  }, [storageKey, events.length]);

  // hide the real box while the intro plays
  useLayoutEffect(() => {
    const target = document.getElementById(targetId);
    if (!target) return;
    target.style.transition = "opacity .35s";
    target.style.opacity = stage === "off" ? "1" : "0";
  }, [stage, targetId]);

  // type
  useEffect(() => {
    if (stage !== "typing") return;
    if (typed >= total) {
      const t = setTimeout(() => setStage("hold"), 200);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setTyped((n) => n + 1), size === "xl" ? 38 : 26);
    return () => clearTimeout(t);
  }, [stage, typed, total, size]);

  // hold, then fly into place
  useEffect(() => {
    if (stage !== "hold") return;
    const t = setTimeout(() => setStage("fly"), 1400);
    return () => clearTimeout(t);
  }, [stage]);

  useLayoutEffect(() => {
    if (stage !== "fly" || !card.current) return;
    const el = card.current;
    const target = document.getElementById(targetId);
    const from = el.getBoundingClientRect();
    const to = target?.getBoundingClientRect();
    if (to && to.width > 0) {
      const scale = to.width / from.width;
      const dx = to.left + to.width / 2 - (from.left + from.width / 2);
      const dy = to.top + (from.height * scale) / 2 - (from.top + from.height / 2);
      el.style.transition = "transform .75s cubic-bezier(.6,.05,.2,1), opacity .75s";
      el.style.transform = `translate(${dx}px, ${dy}px) scale(${scale})`;
    } else {
      el.style.transition = "transform .6s, opacity .6s";
      el.style.transform = "scale(.4)";
      el.style.opacity = "0";
    }
    const t = setTimeout(() => setStage("off"), 760);
    return () => clearTimeout(t);
  }, [stage, targetId]);

  if (stage === "off") return null;
  const skip = () => {
    if (stage === "typing" || stage === "hold") {
      setTyped(total);
      setStage("fly");
    }
  };
  return (
    <div
      className={cx("fixed inset-0 z-50 grid place-items-center p-4 transition-colors duration-700", stage === "fly" ? "bg-ink-950/0" : "bg-ink-950/85 backdrop-blur-sm")}
      onClick={skip}
      role="dialog"
      aria-label="What's going on tonight"
    >
      <div className={cx("w-full animate-pop", size === "xl" ? "max-w-6xl" : "max-w-2xl")}>
        <div ref={card} className="origin-center">
          <Paper events={events} roundNo={roundNo} size={size} typed={stage === "typing" ? typed : undefined} />
        </div>
        <p className={cx("label mt-4 text-center text-ink-400 transition-opacity", stage === "fly" && "opacity-0")}>Tap to skip</p>
      </div>
    </div>
  );
}

/** The last 3 revealed nights: their news and the real shares, to estimate tonight from. */
export function PastNights({ past }: { past: PastNight[] }) {
  const [sel, setSel] = useState(0);
  if (!past.length) return null;
  const p = past[Math.min(sel, past.length - 1)];
  return (
    <div className="panel overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-700/70 px-3 py-2">
        <span className="label text-amber">Last nights</span>
        <div className="flex gap-1">
          {past.map((x, i) => (
            <button
              key={x.round_no}
              onClick={() => setSel(i)}
              className={cx("rounded px-2.5 py-1 text-xs transition-colors", i === sel ? "bg-amber text-ink-950" : "bg-ink-800 text-ink-300 hover:bg-ink-700")}
            >
              {roundName(x.round_no)}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-3 p-3">
        <ul className="space-y-1 rounded bg-[#f2ebd9] px-3 py-2 text-sm font-semibold leading-snug text-[#1c1812]" style={SERIF}>
          {p.events.map((e, i) => <li key={i}>{e}</li>)}
        </ul>
        <SharesTable ratings={p.ratings} title="Real shares that night" />
      </div>
    </div>
  );
}
