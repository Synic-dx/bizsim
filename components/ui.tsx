"use client";

import { useEffect, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import Link from "next/link";
import { EVENT_NAME, GENRES, type GenreCode } from "@/lib/constants";

import { cx } from "@/lib/cx";
export { cx };

// ───────────────────────────── buttons & panels ─────────────────────────────

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default" | "primary" | "red" | "ghost"; loading?: boolean };

export function Button({ variant = "default", loading, className, children, disabled, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx("key", variant === "primary" && "key-primary", variant === "red" && "key-red", variant === "ghost" && "key-ghost", className)}
    >
      {loading ? <Spinner /> : null}
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return (
    <span className={cx("inline-block size-4 rounded-full border-2 border-current border-r-transparent animate-spin", className)} aria-hidden />
  );
}

/** Spinner pinned to the right edge of a text input while a search is in flight. Parent must be `relative`. */
export function InputSpinner({ show, label = "Searching" }: { show: boolean; label?: string }) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cx(
        "pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-amber transition-opacity duration-200",
        show ? "opacity-100" : "opacity-0",
      )}
    >
      <span className="block size-4 animate-spin rounded-full border-2 border-current border-r-transparent [animation-duration:700ms]" />
      <span className="sr-only">{show ? `${label}…` : ""}</span>
    </span>
  );
}

/**
 * Card container. `pad` pads the body only, so a header's divider runs edge to edge
 * and the header label lines up with the content (both use a 16px inset).
 */
export function Panel({ label, right, children, className, rack, pad }: { label?: ReactNode; right?: ReactNode; children: ReactNode; className?: string; rack?: boolean; pad?: boolean }) {
  return (
    <section className={cx("panel min-w-0", rack && "rack", className)}>
      {label || right ? (
        <header className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-ink-700/70 px-4 py-2">
          <div className="label">{label}</div>
          {right}
        </header>
      ) : null}
      {pad ? <div className="p-4">{children}</div> : children}
    </section>
  );
}

export function Field({ label, hint, error, children }: { label: string; hint?: ReactNode; error?: string | null; children: ReactNode }) {
  return (
    <label className="block">
      <span className="label mb-1.5 block">{label}</span>
      {children}
      {error ? <span className="mt-1.5 block text-sm text-down">{error}</span> : hint ? <span className="mt-1.5 block text-sm text-ink-400">{hint}</span> : null}
    </label>
  );
}

export function Notice({ tone = "info", children }: { tone?: "info" | "error" | "ok" | "warn"; children: ReactNode }) {
  const tones = {
    info: "border-ink-600 bg-ink-800 text-ink-200",
    error: "border-down/40 bg-down/10 text-down",
    ok: "border-up/40 bg-up/10 text-up",
    warn: "border-amber/40 bg-amber/10 text-amber",
  };
  return <div role={tone === "error" ? "alert" : "status"} className={cx("rounded-md border px-3.5 py-2.5 text-sm", tones[tone])}>{children}</div>;
}

// ───────────────────────────── money & numbers ─────────────────────────────

export function fmt(n: number, digits = 1) {
  const v = Math.round(n * 10) / 10;
  return Number.isInteger(v) ? v.toLocaleString("en-IN") : v.toLocaleString("en-IN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function Money({ value, sign, className }: { value: number; sign?: boolean; className?: string }) {
  const neg = value < 0;
  return (
    <span className={cx("num whitespace-nowrap", sign && (neg ? "text-down" : value > 0 ? "text-up" : "text-ink-400"), className)}>
      {sign && value > 0 ? "+" : neg ? "−" : ""}₹{fmt(Math.abs(value))}
      <span className="ml-[0.2em] font-sans text-[0.62em] font-medium tracking-normal opacity-60">Cr</span>
    </span>
  );
}

/** Animated count-up for cash and scores. */
export function CountUp({ value, duration = 700, render }: { value: number; duration?: number; render?: (v: number) => ReactNode }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = performance.now();
    const a = from.current;
    const b = value;
    if (a === b) return;
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - start) / duration);
      const e = 1 - Math.pow(1 - k, 3);
      setShown(a + (b - a) * e);
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = b;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      from.current = b;
    };
  }, [value, duration]);
  const v = Math.round(shown * 10) / 10;
  return <>{render ? render(v) : fmt(v)}</>;
}

// ───────────────────────────── broadcast graphics ─────────────────────────────

export function Led({ on = true, color = "up", pulse, className, title }: { on?: boolean; color?: "up" | "red" | "amber" | "off"; pulse?: boolean; className?: string; title?: string }) {
  const c = { up: "bg-up shadow-[0_0_8px_1px] shadow-up/70", red: "bg-onair shadow-[0_0_8px_1px] shadow-onair/70", amber: "bg-amber shadow-[0_0_8px_1px] shadow-amber/70", off: "bg-ink-600" }[on ? color : "off"];
  return <span title={title} aria-label={title} className={cx("inline-block size-2 shrink-0 rounded-full", c, pulse && on && "animate-pulse", className)} />;
}

export function OnAir({ live, label = "On air", className }: { live: boolean; label?: string; className?: string }) {
  return (
    <span
      className={cx(
        "inline-flex items-center gap-2 rounded-[4px] border px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.18em] transition-colors",
        live ? "animate-tally border-onair bg-onair text-white" : "border-ink-600 bg-ink-800 text-ink-400",
        className,
      )}
    >
      <span className={cx("size-1.5 rounded-full", live ? "bg-white" : "bg-ink-500")} />
      {label}
    </span>
  );
}

/** SMPTE-style test bars. The same 6 colours code the genres everywhere. */
export function ColorBars({ className, animated }: { className?: string; animated?: boolean }) {
  const top = ["#c9c9c9", "var(--g-comedy)", "var(--g-docu)", "var(--g-sports)", "var(--g-reality)", "var(--g-crime)", "var(--g-news)"];
  const mid = ["var(--g-news)", "#111", "var(--g-reality)", "#111", "var(--g-docu)", "#111", "#c9c9c9"];
  return (
    <svg viewBox="0 0 70 40" preserveAspectRatio="none" className={cx("block", className)} aria-hidden>
      {top.map((c, i) => (
        <rect key={i} x={i * 10} y={0} width={10.2} height={27} fill={c} style={animated ? { animation: `rise .5s ${i * 60}ms both` } : undefined} />
      ))}
      {mid.map((c, i) => (
        <rect key={`m${i}`} x={i * 10} y={27} width={10.2} height={3.5} fill={c} />
      ))}
      <rect x={0} y={30.5} width={12.5} height={9.5} fill="#0c2b4a" />
      <rect x={12.5} y={30.5} width={12.5} height={9.5} fill="#eee" />
      <rect x={25} y={30.5} width={12.5} height={9.5} fill="#2a0e4a" />
      <rect x={37.5} y={30.5} width={32.5} height={9.5} fill="#0d0d0d" />
      <rect x={50} y={30.5} width={3.4} height={9.5} fill="#050505" />
      <rect x={56.8} y={30.5} width={3.4} height={9.5} fill="#1a1a1a" />
    </svg>
  );
}

/** Lower-third news chyron with a scrolling ticker. */
export function Chyron({ tag, headline, ticker, size = "md" }: { tag: string; headline: string; ticker?: string[]; size?: "md" | "xl" }) {
  const items = ticker?.length ? ticker : [headline];
  return (
    <div className="overflow-hidden rounded-md border border-ink-700 bg-ink-900 shadow-lg">
      <div className="flex items-stretch">
        <div className={cx("display flex items-center bg-onair px-3 text-white", size === "xl" ? "text-2xl lg:text-4xl lg:px-6" : "text-base sm:text-lg")}>{tag}</div>
        <div className={cx("display min-w-0 flex-1 bg-paper px-3 py-2 text-ink-950", size === "xl" ? "text-4xl lg:text-6xl lg:px-6 lg:py-4" : "text-xl sm:text-2xl")}>{headline}</div>
      </div>
      <div className="relative flex overflow-hidden border-t border-ink-700 bg-ink-950 py-1.5">
        <div className={cx("flex shrink-0 animate-marquee gap-10 whitespace-nowrap pr-10 label text-ink-300", size === "xl" && "text-base")}>
          {[...items, ...items, ...items, ...items].map((t, i) => (
            <span key={i} className="flex items-center gap-3">
              <span className="size-1 rounded-full bg-amber" />
              {t}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

export function GenreSwatch({ genre, className }: { genre: GenreCode | null; className?: string }) {
  return (
    <span
      className={cx("inline-block size-2.5 shrink-0 rounded-[2px]", !genre && "border border-dashed border-ink-500", className)}
      style={genre ? { background: GENRES[genre].color } : undefined}
    />
  );
}

export function GenreTag({ genre, className }: { genre: GenreCode | null; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1.5 whitespace-nowrap", className)}>
      <GenreSwatch genre={genre} />
      {genre ? GENRES[genre].name : <span className="text-ink-400">Rerun</span>}
    </span>
  );
}

export function Channel({ n, className }: { n: number; className?: string }) {
  return (
    <span className={cx("num inline-flex items-center rounded-[3px] border border-ink-600 bg-ink-800 px-1.5 text-[10px] font-semibold leading-[18px] text-ink-300", className)}>
      CH{String(n).padStart(2, "0")}
    </span>
  );
}

export function Logo({ className, href = "/", stacked }: { className?: string; href?: string; stacked?: boolean }) {
  return (
    <Link href={href} className={cx("group flex min-w-0 max-w-full items-center gap-2.5", className)} aria-label={`${EVENT_NAME} home`}>
      <span className="relative grid size-8 shrink-0 place-items-center rounded-[5px] border border-ink-600 bg-ink-800">
        <span className="size-2 rounded-full bg-onair shadow-[0_0_8px] shadow-onair group-hover:animate-blink" />
      </span>
      {/* stacked on narrow screens (or when asked), one line otherwise */}
      <span className={cx("display min-w-0 text-[19px] leading-[0.95] tracking-tight", !stacked && "sm:hidden")}>
        <span className="block">Business <span className="text-amber">Simulation</span></span>
        <span className="block">Game</span>
      </span>
      {!stacked ? (
        <span className="display hidden min-w-0 truncate text-[22px] tracking-tight sm:inline">
          Business <span className="text-amber">Simulation</span> Game
        </span>
      ) : null}
    </Link>
  );
}

/** Brief TV static whenever `k` changes (phase transitions). */
export function StaticBurst({ k }: { k: string }) {
  const [shown, setShown] = useState<string | null>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    setShown(k);
    const t = setTimeout(() => setShown(null), 450);
    return () => clearTimeout(t);
  }, [k]);
  return shown ? <div key={shown} className="static-burst" /> : null;
}

// ───────────────────────────── countdown ─────────────────────────────

export function useCountdown(endsAt: string | null, pausedLeft: number | null, serverOffset: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(t);
  }, []);
  if (pausedLeft != null) return { left: pausedLeft, paused: true };
  if (!endsAt) return { left: null as number | null, paused: false };
  const left = Math.max(0, Math.ceil((new Date(endsAt).getTime() - (now + serverOffset)) / 1000));
  return { left, paused: false };
}

export function Clock({ left, paused, size = "md" }: { left: number | null; paused?: boolean; size?: "sm" | "md" | "xl" }) {
  if (left == null) return null;
  const m = Math.floor(left / 60);
  const s = left % 60;
  const urgent = left <= 60 && !paused;
  return (
    <span
      className={cx(
        "num inline-flex items-baseline font-semibold tabular-nums transition-colors",
        urgent ? "text-onair" : "text-paper",
        size === "xl" && "text-[min(28vw,22rem)] leading-none tracking-tighter",
        size === "md" && "text-3xl",
        size === "sm" && "text-lg",
        urgent && left <= 10 && "animate-pulse",
      )}
      aria-live={left <= 10 ? "assertive" : "off"}
    >
      {String(m).padStart(2, "0")}
      <span className={cx(!paused && "animate-blink")}>:</span>
      {String(s).padStart(2, "0")}
      {paused ? <span className="label ml-2 self-center text-amber">paused</span> : null}
    </span>
  );
}

// ───────────────────────────── misc ─────────────────────────────

export function Confirm({
  open, title, body, confirmLabel = "Confirm", needReason, danger, onCancel, onConfirm, children,
}: {
  open: boolean; title: string; body?: ReactNode; confirmLabel?: string; needReason?: boolean; danger?: boolean;
  onCancel: () => void; onConfirm: (reason: string) => void | Promise<void>; children?: ReactNode;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (open) setReason("");
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={onCancel}>
      <div role="dialog" aria-modal className="panel max-h-[92dvh] w-full max-w-md animate-pop overflow-auto p-5" onClick={(e) => e.stopPropagation()}>
        <h2 className="display text-3xl">{title}</h2>
        {body ? <div className="mt-2 text-sm text-ink-300">{body}</div> : null}
        {children}
        {needReason ? (
          <div className="mt-4">
            <Field label="Reason (logged)">
              <input autoFocus className="field" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why are you doing this?" />
            </Field>
          </div>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={onCancel}>Cancel</Button>
          <Button
            variant={danger ? "red" : "primary"}
            loading={busy}
            disabled={needReason && reason.trim().length < 3}
            onClick={async () => {
              setBusy(true);
              try {
                await onConfirm(reason);
              } finally {
                setBusy(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="grid place-items-center gap-3 px-6 py-12 text-center">
      <ColorBars className="h-10 w-16 rounded-sm opacity-60" />
      <div className="display text-2xl text-ink-300">{title}</div>
      {children ? <div className="max-w-sm text-sm text-ink-400">{children}</div> : null}
    </div>
  );
}
