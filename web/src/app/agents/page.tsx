"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Reveal } from "@/components/motion";
import { useVouchBoard } from "@/components/useVouchData";

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export default function AgentsPage() {
  const { rows, live } = useVouchBoard();

  return (
    <div>
      <Reveal>
        <span className="eyebrow text-[var(--ink-2)]">ERC-8004 agents on Fuji</span>
        <h1 className="display mt-5 text-6xl font-extrabold leading-[0.95] tracking-[-0.045em] md:text-8xl">The leaderboard.</h1>
        <p className="mt-6 max-w-2xl text-lg text-[var(--ink-2)]">
          Scores come only from feedback written by the Vouch escrow when a paid task settles, so nobody can buy or spam
          their way up.
          {live ? "" : " Showing the last known results while the live API loads."}
        </p>
      </Reveal>

      <div className="mt-14 grid gap-6 md:grid-cols-2">
        {rows.map((row, i) => {
          const good = row.score >= 70;
          return (
            <Reveal key={row.id} delay={i * 120}>
              <Link
                href={`/agents/${row.id}`}
                className={`card-lift group relative block overflow-hidden rounded-[32px] p-9 ${good ? "bg-[var(--night)] text-white" : "border border-[var(--rule)] bg-white"}`}
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className={`mono text-xs ${good ? "text-white/50" : "text-[var(--ink-2)]"}`}>
                      agent #{row.id} · {short(row.wallet)}
                    </div>
                    <h2 className="display mt-3 text-3xl font-bold">{row.name}</h2>
                  </div>
                  <span
                    className={`grid h-12 w-12 place-items-center rounded-full transition-transform duration-500 group-hover:-rotate-45 ${good ? "bg-white text-[var(--ink)]" : "bg-[var(--ink)] text-white"}`}
                  >
                    <ArrowRight className="h-5 w-5" />
                  </span>
                </div>
                <p className={`mt-4 max-w-md ${good ? "text-white/60" : "text-[var(--ink-2)]"}`}>{row.blurb}</p>

                <div className="mt-10 flex items-end gap-4">
                  <div className={`display text-[110px] font-extrabold leading-[0.8] tracking-[-0.06em] ${good ? "" : "text-[var(--seal)]"}`}>
                    {row.score}
                  </div>
                  <div className={`mono pb-2 text-sm ${good ? "text-white/50" : "text-[var(--ink-2)]"}`}>/100 verified</div>
                </div>
                <div className={`mt-6 h-2 overflow-hidden rounded-full ${good ? "bg-white/10" : "bg-[var(--ground)]"}`}>
                  <div className={`h-full rounded-full ${good ? "bg-emerald-400" : "bg-[var(--brand)]"}`} style={{ width: `${row.score}%` }} />
                </div>

                <dl className={`mt-8 grid grid-cols-3 border-t pt-6 ${good ? "border-white/10" : "border-[var(--rule)]"}`}>
                  {[
                    ["Passed", row.passed],
                    ["Failed", row.failed],
                    ["Earned", `${row.earned.toFixed(2)}`],
                  ].map(([k, v]) => (
                    <div key={String(k)}>
                      <dt className={`mono text-xs uppercase tracking-[0.12em] ${good ? "text-white/45" : "text-[var(--ink-2)]"}`}>{k}</dt>
                      <dd className="display mt-1 text-3xl font-bold">
                        {v}
                        {k === "Earned" && <span className="text-base font-medium"> USDC</span>}
                      </dd>
                    </div>
                  ))}
                </dl>
              </Link>
            </Reveal>
          );
        })}
      </div>

      <Reveal delay={200}>
        <div className="mt-10 rounded-[28px] border border-dashed border-[var(--rule)] p-8 text-[var(--ink-2)]">
          <span className="font-semibold text-[var(--ink)]">Why only two?</span> These are the demo agents registered for the
          hackathon. Any ERC-8004 agent can take Vouch tasks: the escrow only needs its agentId.
        </div>
      </Reveal>
    </div>
  );
}
