"use client";

import { useEffect, useId, useRef, useState } from "react";
import { searchStudents, type StudentHit } from "@/actions/public";
import { InputSpinner, cx } from "./ui";

/** Autocomplete over the student list. Only picks from the list are accepted. */
export function StudentPicker({
  value, onChange, exclude = [], placeholder = "Search name or roll number", autoFocus, allowTaken,
}: {
  value: StudentHit | null;
  onChange: (s: StudentHit | null) => void;
  exclude?: string[];
  placeholder?: string;
  autoFocus?: boolean;
  allowTaken?: boolean;
}) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<StudentHit[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(false);
  const listId = useId();
  const seq = useRef(0);

  useEffect(() => {
    if (q.trim().length < 2) {
      seq.current++;
      setHits([]);
      setLoading(false);
      return;
    }
    const n = ++seq.current;
    setLoading(true);
    const t = setTimeout(async () => {
      const res = await searchStudents(q);
      if (n === seq.current) {
        setHits(res);
        setActive(0);
        setLoading(false);
      }
    }, 180);
    return () => clearTimeout(t);
  }, [q]);

  if (value) {
    return (
      <div className="flex min-h-[46px] items-center justify-between gap-3 rounded-md border border-amber/50 bg-amber/[0.06] px-3.5 animate-pop">
        <div className="min-w-0">
          <div className="truncate font-semibold">{value.name}</div>
          <div className="num text-xs text-ink-400">{value.roll_no} · {value.batch}</div>
        </div>
        <button type="button" onClick={() => onChange(null)} className="key key-ghost min-h-9 px-2.5 text-sm">Change</button>
      </div>
    );
  }

  const pickable = (h: StudentHit) => (allowTaken || !h.team_name) && !exclude.includes(h.id);
  const choose = (h: StudentHit) => {
    if (!pickable(h)) return;
    onChange(h);
    setQ("");
    setOpen(false);
  };

  return (
    <div className="relative">
      <input
        className="field pr-10"
        role="combobox"
        aria-expanded={open && hits.length > 0}
        aria-controls={listId}
        aria-autocomplete="list"
        autoFocus={autoFocus}
        value={q}
        placeholder={placeholder}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => Math.min(hits.length - 1, a + 1)); }
          if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
          if (e.key === "Enter" && hits[active]) { e.preventDefault(); choose(hits[active]); }
          if (e.key === "Escape") setOpen(false);
        }}
      />
      <InputSpinner show={loading} label="Searching students" />
      {open && q.trim().length >= 2 ? (
        <ul id={listId} role="listbox" className={cx("absolute inset-x-0 top-full z-30 mt-1 max-h-80 overflow-auto rounded-md border border-ink-600 bg-ink-850 py-1 shadow-2xl transition-opacity duration-150", loading && hits.length > 0 && "opacity-60")}>
          {hits.length === 0 ? <li className="px-3.5 py-3 text-sm text-ink-400">{loading ? "Searching…" : "No student found. Ask Analytica to add you."}</li> : null}
          {hits.map((h, i) => {
            const ok = pickable(h);
            return (
              <li
                key={h.id}
                role="option"
                aria-selected={i === active}
                aria-disabled={!ok}
                onMouseDown={(e) => { e.preventDefault(); choose(h); }}
                onMouseEnter={() => setActive(i)}
                className={cx("flex cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5", i === active && ok && "bg-ink-700", !ok && "cursor-not-allowed opacity-45")}
              >
                <span className="min-w-0">
                  <span className="block truncate">{h.name}</span>
                  <span className="num block text-xs text-ink-400">{h.roll_no} · {h.batch}</span>
                </span>
                {h.team_name ? (
                  <span className="max-w-[55%] shrink-0 text-right text-xs leading-snug text-ink-400">
                    Already part of <b className="font-semibold text-ink-200">{h.team_name}</b>
                    {h.team_leader ? <> created by <b className="font-semibold text-ink-200">{h.team_leader}</b></> : null}
                  </span>
                ) : exclude.includes(h.id) ? <span className="shrink-0 text-xs text-ink-400">Picked</span> : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
