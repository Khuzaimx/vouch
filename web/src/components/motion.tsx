"use client";

import React, { useEffect, useRef, useState } from "react";

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Runs `onEnter` once when the element scrolls into view. */
function useInView<T extends HTMLElement>(onEnter: () => void, rootMargin = "0px 0px -12% 0px") {
  const ref = useRef<T | null>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === "undefined") {
      onEnter();
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          onEnter();
          io.disconnect();
        }
      },
      { rootMargin }
    );
    io.observe(node);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ref;
}

/** Fades and lifts its children in when they scroll into view. */
export function Reveal({
  children,
  delay = 0,
  className = "",
  as: Tag = "div",
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "section" | "li" | "span";
}) {
  const [shown, setShown] = useState(false);
  const ref = useInView<HTMLElement>(() => setShown(true));
  return React.createElement(
    Tag,
    {
      ref,
      className: `reveal ${className}`,
      "data-shown": shown,
      style: { "--reveal-delay": `${delay}ms` } as React.CSSProperties,
    },
    children
  );
}

/** Counts from 0 to `value` when scrolled into view. */
export function CountUp({
  value,
  decimals = 0,
  prefix = "",
  suffix = "",
  duration = 1600,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
}) {
  const [display, setDisplay] = useState(0);
  const [started, setStarted] = useState(false);
  const ref = useInView<HTMLSpanElement>(() => setStarted(true));

  useEffect(() => {
    if (!started) return;
    if (prefersReducedMotion()) {
      setDisplay(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      setDisplay(value * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [started, value, duration]);

  return (
    <span ref={ref} className="tabular-nums">
      {prefix}
      {display.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}
      {suffix}
    </span>
  );
}

/** Tilts its child toward the pointer, like a card held in the hand. */
export function Tilt({ children, max = 8, className = "" }: { children: React.ReactNode; max?: number; className?: string }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const node = ref.current;
    if (!node || prefersReducedMotion() || e.pointerType !== "mouse") return;
    const r = node.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    node.style.transform = `perspective(1100px) rotateY(${x * max}deg) rotateX(${-y * max}deg)`;
  };
  const reset = () => {
    if (ref.current) ref.current.style.transform = "perspective(1100px) rotateY(0deg) rotateX(0deg)";
  };
  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      onPointerLeave={reset}
      className={className}
      style={{ transition: "transform 0.6s cubic-bezier(0.16, 1, 0.3, 1)", transformStyle: "preserve-3d" }}
    >
      {children}
    </div>
  );
}

/** Headline whose words rise in one after another. */
export function RiseHeadline({ lines, className = "", startDelay = 0 }: { lines: string[]; className?: string; startDelay?: number }) {
  let index = 0;
  return (
    <h1 className={className}>
      {lines.map((line, li) => (
        <span key={li} className="rise-line">
          {line.split(" ").map((word, wi) => {
            const d = startDelay + index++ * 70;
            return (
              <span key={wi} className="rise-word" style={{ "--d": `${d}ms` } as React.CSSProperties}>
                {word}
                {wi < line.split(" ").length - 1 ? " " : ""}
              </span>
            );
          })}
        </span>
      ))}
    </h1>
  );
}
