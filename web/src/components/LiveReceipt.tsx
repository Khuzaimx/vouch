"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";

export interface ReceiptData {
  taskId: number;
  agentName: string;
  fundedAmount: string;
  fundingTx: string;
  submissionURI: string;
  submissionTx: string;
  validatedScore: number;
  validationTx: string;
  settleStatus: "passed" | "failed";
  settleAmount: string;
  settleTx: string;
  blockNumber: number;
}

const defaultSnapshot: ReceiptData = {
  taskId: 41,
  agentName: "Honest Analyst",
  fundedAmount: "1.00 USDC",
  fundingTx: "0x78a1bc40e53a8123498f7e2a4cd918e77a110bf8b5a769854a20b0851ec6df12",
  submissionURI: "token-report.v1",
  submissionTx: "0x9812de4109fa6581907cb51a941ef8c614b0162590ca1593ef20a6189bc91784",
  validatedScore: 92,
  validationTx: "0x34fbc871029da9e17bca8817498cda6089e1a851b9802e1c94b7a15998a63110",
  settleStatus: "passed",
  settleAmount: "1.00 USDC",
  settleTx: "0xd871569102ca198bb4f72198ec4807d89163ef80112456bca971618a0bf91024",
  blockNumber: 61751850
};

export function LiveReceipt({
  data = defaultSnapshot,
  isMini = false
}: {
  data?: ReceiptData;
  isMini?: boolean;
}) {
  const [visibleLines, setVisibleLines] = useState(0);

  useEffect(() => {
    let current = 0;
    const interval = setInterval(() => {
      current++;
      setVisibleLines(current);
      if (current >= 5) clearInterval(interval);
    }, 80);
    return () => clearInterval(interval);
  }, []);

  const explorerBase = "https://testnet.snowtrace.io/tx/";

  return (
    <div className="w-full max-w-[420px] mx-auto select-none">
      <div className="torn-receipt bg-[var(--surface)] border border-b-0 border-[var(--rule)] p-6 pb-2 text-[var(--ink)]">
        {/* Receipt Header */}
        <div className="border-b border-dashed border-[var(--rule)] pb-4 mb-4 flex justify-between items-baseline">
          <div>
            <div className="font-bold text-lg tracking-tight uppercase">Vouch Receipt</div>
            <div className="text-xs text-[var(--ink-2)]">Task #{data.taskId}</div>
          </div>
          <div className="text-right">
            <div className="text-xs text-[var(--ink-2)]">Avalanche Fuji</div>
            <div className="mono text-xs font-medium">Block {data.blockNumber}</div>
          </div>
        </div>

        {/* Line Items */}
        <div className="space-y-3 text-sm">
          {/* Line 1: Agent */}
          <div
            className={`flex justify-between items-center transition-opacity duration-150 ${
              visibleLines >= 1 ? "opacity-100" : "opacity-0"
            }`}
          >
            <span className="text-[var(--ink-2)]">Agent</span>
            <span className="font-medium text-right">{data.agentName}</span>
          </div>

          {/* Line 2: Funded */}
          <div
            className={`flex justify-between items-center transition-opacity duration-150 ${
              visibleLines >= 2 ? "opacity-100" : "opacity-0"
            }`}
          >
            <span className="text-[var(--ink-2)]">Funded</span>
            <div className="flex items-center gap-2">
              <span className="mono font-semibold">{data.fundedAmount}</span>
              <a
                href={`${explorerBase}${data.fundingTx}`}
                target="_blank"
                rel="noreferrer"
                aria-label="View funding transaction on Snowtrace"
                className="text-[var(--ink-2)] hover:text-[var(--seal)]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Line 3: Submitted */}
          <div
            className={`flex justify-between items-center transition-opacity duration-150 ${
              visibleLines >= 3 ? "opacity-100" : "opacity-0"
            }`}
          >
            <span className="text-[var(--ink-2)]">Submitted</span>
            <div className="flex items-center gap-2">
              <span className="mono text-xs">{data.submissionURI}</span>
              <a
                href={`${explorerBase}${data.submissionTx}`}
                target="_blank"
                rel="noreferrer"
                aria-label="View submission transaction on Snowtrace"
                className="text-[var(--ink-2)] hover:text-[var(--seal)]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Line 4: Validated */}
          <div
            className={`flex justify-between items-center transition-opacity duration-150 ${
              visibleLines >= 4 ? "opacity-100" : "opacity-0"
            }`}
          >
            <span className="text-[var(--ink-2)]">Validated</span>
            <div className="flex items-center gap-2">
              <span className="mono font-semibold">{data.validatedScore} / 100</span>
              <a
                href={`${explorerBase}${data.validationTx}`}
                target="_blank"
                rel="noreferrer"
                aria-label="View validation transaction on Snowtrace"
                className="text-[var(--ink-2)] hover:text-[var(--seal)]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Line 5: Settled */}
          <div
            className={`flex justify-between items-center transition-opacity duration-150 ${
              visibleLines >= 5 ? "opacity-100" : "opacity-0"
            }`}
          >
            <span className="text-[var(--ink-2)]">
              {data.settleStatus === "passed" ? "Paid" : "Refunded"}
            </span>
            <div className="flex items-center gap-2">
              <span className="mono font-bold text-[var(--pass)]">
                {data.settleAmount}
              </span>
              <a
                href={`${explorerBase}${data.settleTx}`}
                target="_blank"
                rel="noreferrer"
                aria-label="View settlement transaction on Snowtrace"
                className="text-[var(--ink-2)] hover:text-[var(--seal)]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>

        {/* Verdict Stamp */}
        <div className="mt-6 mb-2 flex justify-center h-28 relative">
          {visibleLines >= 5 && (
            <div className="stamp-animated">
              {data.settleStatus === "passed" ? (
                /* VERIFIED Stamp in Seal Color */
                <svg width="150" height="100" viewBox="0 0 150 100" className="overflow-visible">
                  <rect
                    x="5"
                    y="5"
                    width="140"
                    height="90"
                    rx="8"
                    fill="none"
                    stroke="var(--seal)"
                    strokeWidth="3.5"
                    strokeDasharray="4 2"
                    opacity="0.9"
                  />
                  <rect
                    x="10"
                    y="10"
                    width="130"
                    height="80"
                    rx="6"
                    fill="none"
                    stroke="var(--seal)"
                    strokeWidth="2"
                    opacity="0.8"
                  />
                  <text
                    x="75"
                    y="45"
                    textAnchor="middle"
                    fill="var(--seal)"
                    fontSize="21"
                    fontWeight="800"
                    fontFamily="var(--font-bricolage), sans-serif"
                    letterSpacing="2"
                  >
                    VERIFIED
                  </text>
                  <text
                    x="75"
                    y="72"
                    textAnchor="middle"
                    fill="var(--seal)"
                    fontSize="18"
                    fontWeight="700"
                    fontFamily="var(--font-ibm-plex-mono), monospace"
                  >
                    SCORE {data.validatedScore}
                  </text>
                </svg>
              ) : (
                /* REFUNDED Stamp in Ink-2 Color */
                <svg width="150" height="100" viewBox="0 0 150 100" className="overflow-visible">
                  <rect
                    x="5"
                    y="5"
                    width="140"
                    height="90"
                    rx="8"
                    fill="none"
                    stroke="var(--ink-2)"
                    strokeWidth="3.5"
                    strokeDasharray="4 2"
                    opacity="0.9"
                  />
                  <rect
                    x="10"
                    y="10"
                    width="130"
                    height="80"
                    rx="6"
                    fill="none"
                    stroke="var(--ink-2)"
                    strokeWidth="2"
                    opacity="0.8"
                  />
                  <text
                    x="75"
                    y="45"
                    textAnchor="middle"
                    fill="var(--ink-2)"
                    fontSize="21"
                    fontWeight="800"
                    fontFamily="var(--font-bricolage), sans-serif"
                    letterSpacing="2"
                  >
                    REFUNDED
                  </text>
                  <text
                    x="75"
                    y="72"
                    textAnchor="middle"
                    fill="var(--ink-2)"
                    fontSize="16"
                    fontWeight="700"
                    fontFamily="var(--font-ibm-plex-mono), monospace"
                  >
                    CAPPED {data.validatedScore}
                  </text>
                </svg>
              )}
            </div>
          )}
        </div>

        {!isMini && (
          <div className="pt-2 border-t border-dashed border-[var(--rule)] text-center text-[11px] text-[var(--ink-2)] mono">
            SETTLED VIA ERC-8004 TRUST PROTOCOL
          </div>
        )}
      </div>

      {/* Torn zigzag edge */}
      <div className="torn-edge" />
    </div>
  );
}

