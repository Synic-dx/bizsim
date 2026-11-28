"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx } from "./ui";

/** Slides its children in from the left or right the first time they scroll into view. */
export function Reveal({ from = "left", delay = 0, className, children }: { from?: "left" | "right" | "up"; delay?: number; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.18, rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const hidden = from === "left" ? "-translate-x-24 opacity-0" : from === "right" ? "translate-x-24 opacity-0" : "translate-y-12 opacity-0";
  return (
    <div
      ref={ref}
      className={cx("transition-[transform,opacity] duration-[900ms] ease-[cubic-bezier(.16,1,.3,1)] will-change-transform", shown ? "translate-x-0 translate-y-0 opacity-100" : hidden, className)}
      style={{ transitionDelay: shown ? `${delay}ms` : "0ms" }}
    >
      {children}
    </div>
  );
}
