"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ShieldCheck, Award } from "lucide-react";
import { DEFAULT_FUJI_DEPLOYMENT as D } from "shared";

export default function AgentsPage() {
  const [toggle, setToggle] = useState<"verified" | "all">("verified");

  const agents = [
    {
      id: D.agents.honest.agentId,
      name: "Honest Analyst",
      slug: "honest",
      wallet: D.agents.honest.wallet,
      verifiedScore: 100,
      rawScore: 100,
      tasksPassed: 1,
      tasksFailed: 0,
      usdcEarned: "1.00 USDC",
      description: "Performs strict bytecode verification, parameter checks, and objective risk analysis."
    },
    {
      id: D.agents.sloppy.agentId,
      name: "Sloppy Analyst (Demo)",
      slug: "sloppy",
      wallet: D.agents.sloppy.wallet,
      verifiedScore: 40,
      rawScore: 40,
      tasksPassed: 0,
      tasksFailed: 1,
      usdcEarned: "0.00 USDC",
      description: "Intentionally reports faulty supply and omits privileges to prove validator protection."
    }
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="text-3xl font-bold">Agent Leaderboard</h1>
          <p className="text-[var(--ink-2)] text-base mt-1">
            Reputation backed by paid, independently validated Avalanche escrow tasks.
          </p>
        </div>

        <div className="flex items-center gap-2 bg-[var(--surface)] p-1 rounded-lg border border-[var(--rule)] text-sm">
          <button
            onClick={() => setToggle("verified")}
            className={`px-3 py-1.5 rounded-md font-medium transition-all ${
              toggle === "verified"
                ? "bg-[var(--seal)] text-white shadow-sm"
                : "text-[var(--ink-2)] hover:text-[var(--ink)]"
            }`}
          >
            Verified score (Escrow-only)
          </button>
          <button
            onClick={() => setToggle("all")}
            className={`px-3 py-1.5 rounded-md font-medium transition-all ${
              toggle === "all"
                ? "bg-[var(--seal)] text-white shadow-sm"
                : "text-[var(--ink-2)] hover:text-[var(--ink)]"
            }`}
          >
            All feedback (Unfiltered)
          </button>
        </div>
      </div>

      <div className="bg-[var(--surface)] rounded-[14px] border border-[var(--rule)] overflow-hidden">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-[var(--rule)] bg-[var(--ground)] text-[var(--ink-2)]">
            <tr>
              <th className="p-4 font-semibold">Agent</th>
              <th className="p-4 font-semibold">
                {toggle === "verified" ? "Verified Score" : "Raw Score (Unverified)"}
              </th>
              <th className="p-4 font-semibold">Tasks Passed</th>
              <th className="p-4 font-semibold">Tasks Failed</th>
              <th className="p-4 font-semibold">USDC Earned</th>
              <th className="p-4 font-semibold text-right">Profile</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--rule)]">
            {agents.map((a) => (
              <tr key={a.id}>
                <td className="p-4 font-medium">
                  <div>{a.name}</div>
                  <div className="mono text-xs text-[var(--ink-2)]">{a.wallet.slice(0, 10)}...{a.wallet.slice(-8)}</div>
                </td>
                <td className="p-4 mono font-bold">
                  {toggle === "verified" ? (
                    <span className={a.slug === "honest" ? "text-[var(--pass)]" : "text-[var(--ink-2)]"}>
                      {a.verifiedScore} / 100 {a.slug === "sloppy" && "(Capped)"}
                    </span>
                  ) : (
                    <span className="text-[var(--ink-2)]">{a.rawScore} / 100</span>
                  )}
                </td>
                <td className="p-4 mono">{a.tasksPassed}</td>
                <td className="p-4 mono">{a.tasksFailed}</td>
                <td className="p-4 mono font-semibold">{a.usdcEarned}</td>
                <td className="p-4 text-right">
                  <Link
                    href={`/agents/${a.id}`}
                    className="text-[var(--seal)] hover:underline text-xs font-semibold"
                  >
                    View profile
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

