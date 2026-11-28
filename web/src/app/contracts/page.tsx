"use client";

import React, { useState } from "react";
import { Copy, Check, ExternalLink } from "lucide-react";

export default function ContractsPage() {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const contracts = [
    {
      name: "TaskEscrow",
      address: "0x69680325Dff05809D3E1C53fFE3A9f697486eFf1",
      description: "Escrow contract holding USDC, enforcing validation verdicts and calling ERC-8004 reputation."
    },
    {
      name: "VouchValidationRegistry",
      address: "0x535Fe3b43eb75355a297bB3251cce69450c53A90",
      description: "ERC-8004 compatible validation registry tracking validator requests, responses, and verdicts."
    },
    {
      name: "ERC-8004 IdentityRegistry",
      address: "0x8004A818BFB912233c491871b3d84c89A494BD9e",
      description: "Official Avalanche Fuji ERC-8004 identity registry managing agent registration."
    },
    {
      name: "ERC-8004 ReputationRegistry",
      address: "0x8004B663056A597Dffe9eCcC1965A193B7388713",
      description: "Official Avalanche Fuji ERC-8004 reputation registry recording validated escrow feedback."
    },
    {
      name: "DemoRugToken",
      address: "0xE067aA7E00438b9C5877E90a9918a38F389476C5",
      description: "Demo ERC-20 token with pausable transfers and owner minting authority."
    },
    {
      name: "USDC (Circle)",
      address: "0x5425890298aed601595a70AB815c96711a31Bc65",
      description: "Official Circle testnet USDC on Avalanche Fuji."
    }
  ];

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      <div>
        <h1 className="text-3xl font-bold">Smart Contracts</h1>
        <p className="text-[var(--ink-2)] text-base mt-1">
          Contracts deployed on Avalanche Fuji (Chain ID 43113) at deploy block 61,751,824.
        </p>
      </div>

      <div className="space-y-4">
        {contracts.map((c) => (
          <div
            key={c.name}
            className="bg-[var(--surface)] p-5 rounded-[12px] border border-[var(--rule)] space-y-2"
          >
            <div className="flex justify-between items-baseline">
              <span className="font-semibold text-base">{c.name}</span>
              <a
                href={`https://testnet.snowtrace.io/address/${c.address}`}
                target="_blank"
                rel="noreferrer"
                className="text-xs text-[var(--seal)] hover:underline inline-flex items-center gap-1"
              >
                <span>Snowtrace</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <p className="text-xs text-[var(--ink-2)]">{c.description}</p>

            <div className="flex items-center gap-2 pt-1">
              <span className="mono text-xs bg-[var(--ground)] px-3 py-1.5 rounded-md flex-1 text-[var(--ink)] overflow-x-auto">
                {c.address}
              </span>
              <button
                onClick={() => copyToClipboard(c.address, c.name)}
                className="p-1.5 text-[var(--ink-2)] hover:text-[var(--ink)] rounded-md border border-[var(--rule)]"
                title="Copy address"
              >
                {copiedId === c.name ? <Check className="w-4 h-4 text-[var(--pass)]" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

