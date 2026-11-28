"use client";

import React, { useRef } from "react";

const COLS = 22;
const ROWS = 12;
const GAP = 64;

// Deterministic "random" so server and client render the same lattice.
const rand = (i: number) => {
  const x = Math.sin(i * 12.9898) * 43758.5453;
  return x - Math.floor(x);
};

/** Dark animated backdrop: a lattice of the Vouch diamond, red cells that light up like
 *  validated tasks, a slow ring, and a red glow that follows the pointer. */
export function HeroScene({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement | null>(null);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const node = ref.current;
    if (!node) return;
    const r = node.getBoundingClientRect();
    node.style.setProperty("--mx", `${e.clientX - r.left}px`);
    node.style.setProperty("--my", `${e.clientY - r.top}px`);
  };

  const cells: React.ReactNode[] = [];
  for (let row = 0; row < ROWS; row++) {
    for (let col = 0; col < COLS; col++) {
      const i = row * COLS + col;
      const cx = col * GAP + (row % 2 ? GAP / 2 : 0);
      const cy = row * GAP * 0.62;
      const s = 7;
      const points = `${cx},${cy - s} ${cx + s},${cy} ${cx},${cy + s} ${cx - s},${cy}`;
      // A wave travels diagonally across the lattice.
      const delay = ((col + row) * 0.18 + rand(i) * 0.6).toFixed(2);
      cells.push(
        <polygon
          key={i}
          points={points}
          className="lattice-cell"
          fill="none"
          stroke="rgba(255,255,255,0.6)"
          strokeWidth="1"
          style={{ "--d": `${delay}s` } as React.CSSProperties}
        />
      );
      if (rand(i + 7) > 0.93) {
        cells.push(
          <polygon
            key={`h${i}`}
            points={points}
            className="lattice-hot"
            fill="#FF3333"
            style={{ "--d": `${(rand(i + 3) * 4.5).toFixed(2)}s` } as React.CSSProperties}
          />
        );
      }
    }
  }

  return (
    <div
      ref={ref}
      onPointerMove={onMove}
      className="grain relative overflow-hidden bg-[var(--night)] text-white"
      style={{ "--mx": "70%", "--my": "30%" } as React.CSSProperties}
    >
      {/* Lattice */}
      <svg
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
        viewBox={`0 0 ${COLS * GAP} ${ROWS * GAP * 0.62}`}
        preserveAspectRatio="xMidYMid slice"
      >
        {cells}
      </svg>

      {/* Big slow ring, echoing the logo */}
      <svg
        aria-hidden="true"
        viewBox="0 0 200 200"
        className="spin-slow pointer-events-none absolute -right-40 top-1/2 h-[760px] w-[760px] -translate-y-1/2 opacity-[0.10]"
      >
        <path d="M100 6 L194 100 L100 194 L6 100 Z M100 40 L40 100 L100 160 L160 100 Z" fill="#fff" fillRule="evenodd" />
      </svg>

      {/* Pointer glow + fixed red glow + vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(600px circle at var(--mx) var(--my), rgba(255,51,51,0.16), transparent 60%)," +
            "radial-gradient(900px 500px at 85% 110%, rgba(255,51,51,0.22), transparent 70%)," +
            "linear-gradient(90deg, rgba(11,11,14,0.92) 0%, rgba(11,11,14,0.7) 38%, rgba(11,11,14,0) 62%)," +
            "linear-gradient(180deg, rgba(11,11,14,0.2) 0%, rgba(11,11,14,0) 40%, rgba(11,11,14,0.85) 100%)",
        }}
      />

      <div className="relative z-[2]">{children}</div>
    </div>
  );
}
