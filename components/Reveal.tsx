"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "./ui";

// One IntersectionObserver for every <Reveal> on the page (cheaper than one each).
type Cb = () => void;
let io: IntersectionObserver | null = null;
const callbacks = new WeakMap<Element, Cb>();
function observe(el: Element, cb: Cb) {
  if (!io) {
    io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          callbacks.get(e.target)?.();
          callbacks.delete(e.target);
          io!.unobserve(e.target);
        }
      },
      { threshold: 0, rootMargin: "0px 0px -10% 0px" },
    );
  }
  callbacks.set(el, cb);
  io.observe(el);
  return () => {
    callbacks.delete(el);
    io?.unobserve(el);
  };
}

/** Slides its children in from the left, right or below the first time they scroll into view. */
export function Reveal({ from = "left", delay = 0, className, children }: { from?: "left" | "right" | "up"; delay?: number; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(true);
      setSettled(true);
      return;
    }
    return observe(el, () => setShown(true));
  }, []);

  const hidden = from === "left" ? "-translate-x-24 opacity-0" : from === "right" ? "translate-x-24 opacity-0" : "translate-y-12 opacity-0";
  return (
    <div
      ref={ref}
      onTransitionEnd={() => shown && setSettled(true)}
      className={cx(
        "transition-[transform,opacity] duration-[900ms] ease-[cubic-bezier(.16,1,.3,1)]",
        !settled && "will-change-transform", // GPU layer only while animating
        shown ? "translate-x-0 translate-y-0 opacity-100" : hidden,
        className,
      )}
      style={{ transitionDelay: shown ? `${delay}ms` : "0ms" }}
    >
      {children}
    </div>
  );
}
