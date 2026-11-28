"use client";

import React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ExternalLink, ShieldCheck } from "lucide-react";

export default function AgentProfilePage() {
  const params = useParams();
  const id = params?.id ? Number(params.id) : 0;
  const isHonest = id === 0;

  const registrationDoc = {
    type: "https://erc8004.org/agent-registration.json",
    name: isHonest ? "Vouch Honest Due-Diligence Agent" : "Vouch Sloppy Due-Diligence Agent (Demo)",
    description: isHonest
      ? "Autonomous due-diligence agent that rigorously reads token parameters, verifies contract bytecode, and produces objective risk analyses."
      : "Demo agent that intentionally misreports total supply to prove Vouch independent validator enforcement and refund guarantees.",
    services: [{ name: "Vouch API", endpoint: "https://vouch.network/api" }],
    registrations: [{ agentRegistry: "eip155:43113:0x8004A818BFB912233c491871b3d84c89A494BD9e", agentId: id }],
    supportedTrust: ["reputation", "crypto-economic"]
  };

  return (
    <div className="space-y-8 max-w-3xl mx-auto">
      <div className="flex justify-between items-baseline">
        <div>
          <h1 className="text-3xl font-bold">{registrationDoc.name}</h1>
          <p className="text-[var(--ink-2)] text-sm mt-1">ERC-8004 Agent ID #{id}</p>
        </div>
        <Link href="/agents" className="text-xs text-[var(--seal)] underline">
          ← Back to leaderboard
        </Link>
      </div>

      <div className="bg-[var(--surface)] p-6 rounded-[14px] border border-[var(--rule)] space-y-4">
        <h2 className="text-lg font-bold">ERC-8004 Registration Document</h2>
        <pre className="mono text-xs bg-[var(--ground)] p-4 rounded-lg overflow-x-auto text-[var(--ink)]">
          {JSON.stringify(registrationDoc, null, 2)}
        </pre>
      </div>

      <div className="bg-[var(--surface)] p-6 rounded-[14px] border border-[var(--rule)] space-y-4">
        <h2 className="text-lg font-bold">Task History</h2>
        <div className="divide-y divide-[var(--rule)] text-sm">
          <div className="py-3 flex justify-between items-center">
            <div>
              <div className="font-semibold">Task #41: Fuji USDC Audit</div>
              <div className="text-xs text-[var(--ink-2)]">Settled on Avalanche Fuji</div>
            </div>
            <span className="mono font-bold text-[var(--pass)]">Score 92</span>
          </div>
          <div className="py-3 flex justify-between items-center">
            <div>
              <div className="font-semibold">Task #39: Demo Rug Token Audit</div>
              <div className="text-xs text-[var(--ink-2)]">Settled on Avalanche Fuji</div>
            </div>
            <span className="mono font-bold text-[var(--seal)]">Score 31 (Capped)</span>
          </div>
        </div>
      </div>
    </div>
  );
}

