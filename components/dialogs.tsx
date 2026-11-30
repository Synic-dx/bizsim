"use client";

/**
 * In-app replacements for window.confirm / prompt / alert, plus toasts.
 * Call them from anywhere: `if (await confirmBox("Lock now?")) …`, `const n = await promptBox("How many?", "6")`,
 * `notify("Saved")`. <DialogHost /> (mounted once in the root layout) renders them.
 */
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { cx } from "@/lib/cx";

type Tone = "default" | "danger";
type ConfirmOpts = { title?: string; body?: ReactNode; ok?: string; cancel?: string; tone?: Tone };
type PromptOpts = ConfirmOpts & { defaultValue?: string; placeholder?: string; type?: "text" | "number"; multiline?: boolean; validate?: (v: string) => string | null };
type Dialog =
  | { id: number; kind: "confirm"; opts: ConfirmOpts; resolve: (v: boolean) => void }
  | { id: number; kind: "prompt"; opts: PromptOpts; resolve: (v: string | null) => void };
type Toast = { id: number; text: ReactNode; tone: "ok" | "error" | "info" };

let dialogs: Dialog[] = [];
let toasts: Toast[] = [];
let seq = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => (subs.add(f), () => subs.delete(f));
let snapshot = { dialogs, toasts };
const getSnap = () => snapshot;
const EMPTY = { dialogs: [] as Dialog[], toasts: [] as Toast[] };
const set = (d: Dialog[], t: Toast[]) => { dialogs = d; toasts = t; snapshot = { dialogs, toasts }; emit(); };

/** Split "Title\n\nmore text" style messages into a title and body. */
function norm<T extends ConfirmOpts>(m: string | T): T {
  if (typeof m !== "string") return m;
  const [title, ...rest] = m.split(/\n\n/);
  return { title, body: rest.join("\n\n") || undefined } as T;
}

export function confirmBox(message: string | ConfirmOpts): Promise<boolean> {
  return new Promise((resolve) => set([...dialogs, { id: ++seq, kind: "confirm", opts: norm(message), resolve }], toasts));
}

export function promptBox(message: string | PromptOpts, defaultValue?: string): Promise<string | null> {
  const opts = norm<PromptOpts>(message);
  if (defaultValue !== undefined) opts.defaultValue = defaultValue;
  return new Promise((resolve) => set([...dialogs, { id: ++seq, kind: "prompt", opts, resolve }], toasts));
}

export function notify(text: ReactNode, tone: Toast["tone"] = "ok") {
  const id = ++seq;
  set(dialogs, [...toasts, { id, text, tone }]);
  setTimeout(() => set(dialogs, toasts.filter((t) => t.id !== id)), tone === "error" ? 6000 : 2800);
}

function close(d: Dialog, value: boolean | string | null) {
  set(dialogs.filter((x) => x.id !== d.id), toasts);
  (d.resolve as (v: boolean | string | null) => void)(value);
}

export function DialogHost() {
  const { dialogs: ds, toasts: ts } = useSyncExternalStore(subscribe, getSnap, () => EMPTY);
  const top = ds[ds.length - 1];
  return (
    <>
      {top ? <DialogView key={top.id} d={top} /> : null}
      <div className="pointer-events-none fixed inset-x-3 bottom-3 z-[80] flex flex-col gap-2 sm:inset-x-auto sm:bottom-4 sm:right-4 sm:w-80">
        {ts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={cx(
              "pointer-events-auto animate-pop rounded-md border px-4 py-3 text-sm shadow-2xl backdrop-blur",
              t.tone === "ok" && "border-up/40 bg-ink-850/95 text-up",
              t.tone === "error" && "border-down/50 bg-[#2a1310]/95 text-down",
              t.tone === "info" && "border-ink-600 bg-ink-850/95 text-paper",
            )}
          >
            {t.text}
          </div>
        ))}
      </div>
    </>
  );
}

function DialogView({ d }: { d: Dialog }) {
  const o = d.opts;
  const isPrompt = d.kind === "prompt";
  const p = isPrompt ? (o as PromptOpts) : null;
  const [value, setValue] = useState(p?.defaultValue ?? "");
  const [err, setErr] = useState<string | null>(null);
  const [shown, setShown] = useState(false);
  const input = useRef<HTMLInputElement & HTMLTextAreaElement>(null);
  const okBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const t = requestAnimationFrame(() => setShown(true));
    (isPrompt ? input.current : okBtn.current)?.focus();
    if (isPrompt) input.current?.select();
    return () => cancelAnimationFrame(t);
  }, [isPrompt]);

  const cancel = () => close(d, isPrompt ? null : false);
  const submit = () => {
    if (!isPrompt) return close(d, true);
    const e = p?.validate?.(value) ?? null;
    if (e) return setErr(e);
    close(d, value);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancel();
      if (e.key === "Enter" && !(p?.multiline && !e.metaKey && !e.ctrlKey)) { e.preventDefault(); submit(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const danger = o.tone === "danger";
  return (
    <div className={cx("fixed inset-0 z-[90] flex items-end justify-center p-3 transition-colors duration-200 sm:items-center sm:p-4", shown ? "bg-black/70 backdrop-blur-[2px]" : "bg-black/0")} onMouseDown={cancel}>
      <div
        role="alertdialog"
        aria-modal
        className={cx("panel w-full max-w-md p-5 transition-all duration-200 sm:p-6", shown ? "translate-y-0 scale-100 opacity-100" : "translate-y-3 scale-[.97] opacity-0", danger && "border-down/40")}
        onMouseDown={(e) => e.stopPropagation()}
      >
        {o.title ? <h2 className={cx("display text-3xl leading-tight", danger && "text-down")}>{o.title}</h2> : null}
        {o.body ? <div className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-300">{o.body}</div> : null}
        {isPrompt ? (
          <div className="mt-4">
            {p?.multiline ? (
              <textarea ref={input} className="field min-h-24" value={value} placeholder={p?.placeholder} onChange={(e) => { setValue(e.target.value); setErr(null); }} />
            ) : (
              <input ref={input} className="field" type={p?.type ?? "text"} value={value} placeholder={p?.placeholder} onChange={(e) => { setValue(e.target.value); setErr(null); }} />
            )}
            {err ? <p className="mt-1.5 text-xs text-down">{err}</p> : null}
          </div>
        ) : null}
        <div className="mt-5 flex justify-end gap-2">
          <button className="key key-ghost min-h-10 px-4" onClick={cancel}>{o.cancel ?? "Cancel"}</button>
          <button ref={okBtn} className={cx("key min-h-10 px-5", danger ? "key-red" : "key-primary")} onClick={submit}>{o.ok ?? "OK"}</button>
        </div>
      </div>
    </div>
  );
}
