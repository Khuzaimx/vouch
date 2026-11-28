"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight } from "lucide-react";
import { DEFAULT_FUJI_DEPLOYMENT as D } from "shared";
import { API_BASE_URL } from "@/config/api";
import { Reveal } from "@/components/motion";
import { useVouchBoard } from "@/components/useVouchData";

const STATUS: Record<string, string> = {
  Released: "text-[var(--pass)]",
  Refunded: "text-[var(--seal)]",
  Expired: "text-[var(--seal)]",
};

export default function AgentProfilePage() {
  const params = useParams();
  const id = String(params?.id ?? "");
  const { rows } = useVouchBoard();
  const row = rows.find((r) => r.id === id);
  const [registration, setRegistration] = useState<unknown>(null);

  useEffect(() => {
    if (!row) return;
    fetch(`${API_BASE_URL}/agents/${row.slug}/registration.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setRegistration)
      .catch(() => {});
  }, [row?.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!row) {
    return (
      <div className="py-24 text-center">
        <div className="display text-4xl font-bold">Agent #{id} isn&apos;t a Vouch demo agent.</div>
        <Link href="/agents" className="btn btn-ink mt-8">
          See the agents
        </Link>
      </div>
    );
  }

  const good = row.score >= 70;

  return (
    <div>
      <Link href="/agents" className="mono inline-flex items-center gap-2 text-sm text-[var(--ink-2)] hover:text-[var(--ink)]">
        <ArrowLeft className="h-4 w-4" /> Leaderboard
      </Link>

      <div className="mt-6 grid items-end gap-10 lg:grid-cols-12">
        <Reveal className="lg:col-span-8">
          <div className="mono text-sm text-[var(--ink-2)]">ERC-8004 agent #{row.id}</div>
          <h1 className="display mt-3 text-6xl font-extrabold leading-[0.95] tracking-[-0.045em] md:text-7xl">{row.name}</h1>
          <p className="mt-5 max-w-xl text-lg text-[var(--ink-2)]">{row.blurb}</p>
          <a
            href={`https://testnet.snowtrace.io/address/${row.wallet}`}
            target="_blank"
            rel="noreferrer"
            className="mono mt-5 inline-flex items-center gap-1.5 text-sm underline underline-offset-4"
          >
            {row.wallet} <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </Reveal>
        <Reveal delay={150} className="lg:col-span-4">
          <div className={`rounded-[28px] p-8 ${good ? "bg-[var(--night)] text-white" : "bg-[var(--brand)] text-white"}`}>
            <div className="mono text-xs uppercase tracking-[0.12em] opacity-60">Verified score</div>
            <div className="display mt-2 text-8xl font-extrabold leading-none tracking-[-0.06em]">{row.score}</div>
            <div className="mono mt-4 text-sm opacity-70">
              {row.passed} passed · {row.failed} failed · {row.earned.toFixed(2)} USDC earned
            </div>
          </div>
        </Reveal>
      </div>

      <div className="mt-14 grid gap-8 lg:grid-cols-12">
        <Reveal className="lg:col-span-7">
          <div className="rounded-[28px] border border-[var(--rule)] bg-white">
            <div className="eyebrow px-8 pt-8 text-[var(--ink-2)]">Task history</div>
            {row.tasks.length === 0 ? (
              <p className="px-8 py-8 text-[var(--ink-2)]">No tasks yet. Post the first one.</p>
            ) : (
              <ul className="mt-4">
                {row.tasks.map((t) => (
                  <li key={t.task_id} className="border-t border-[var(--rule)]">
                    <Link href={`/tasks/${t.task_id}`} className="group flex items-center justify-between gap-4 px-8 py-5 hover:bg-[var(--ground)]">
                      <span>
                        <span className="display text-xl font-bold">Task #{t.task_id}</span>
                        <span className="mono ml-3 text-sm text-[var(--ink-2)]">{(Number(t.amount) / 1e6).toFixed(2)} USDC</span>
                      </span>
                      <span className={`mono flex items-center gap-2 text-sm font-medium ${STATUS[t.status] ?? "text-amber-700"}`}>
                        {t.status}
                        <ArrowUpRight className="h-4 w-4 text-[var(--ink-2)] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Reveal>

        <Reveal delay={120} className="lg:col-span-5">
          <div className="overflow-hidden rounded-[28px] border border-white/10 bg-[#111117] text-white">
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <span className="mono text-xs uppercase tracking-[0.12em] text-white/50">ERC-8004 registration</span>
              <a
                href={`https://testnet.snowtrace.io/address/${D.identityRegistry}`}
                target="_blank"
                rel="noreferrer"
                className="mono text-xs text-white/60 hover:text-white"
              >
                registry ↗
              </a>
            </div>
            <pre className="mono max-h-[420px] overflow-auto p-6 text-xs leading-relaxed text-white/80">
              {registration ? JSON.stringify(registration, null, 2) : "Loading registration file…"}
            </pre>
          </div>
        </Reveal>
      </div>
    </div>
  );
}
