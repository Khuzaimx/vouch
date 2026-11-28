"use client";

import React, { useState, useEffect } from "react";
import { useParams } from "next/navigation";
import { LiveReceipt } from "@/components/LiveReceipt";
import { ExternalLink, CheckCircle2, Clock, XCircle } from "lucide-react";
import { API_BASE_URL } from "@/config/api";

export default function TaskDetailPage() {
  const params = useParams();
  const taskId = params?.id ? Number(params.id) : 41;

  const [taskData, setTaskData] = useState<any>(null);

  useEffect(() => {
    const fetchTask = () => {
      fetch(`${API_BASE_URL}/tasks/${taskId}`)
        .then((res) => res.json())
        .then((data) => {
          if (data && !data.error) setTaskData(data);
        })
        .catch(() => {});
    };

    fetchTask();
    const interval = setInterval(fetchTask, 3000);
    return () => clearInterval(interval);
  }, [taskId]);

  const steps = [
    { title: "Task Funded", time: "10 mins ago", status: "done", actor: "Client (0x78FC...c6f3)", tx: "0x78a1bc40e53a8123498f7e2a4cd918e77a110bf8b5a769854a20b0851ec6df12" },
    { title: "Work Submitted", time: "8 mins ago", status: "done", actor: "Honest Analyst (0xF8E7...Da2f)", tx: "0x9812de4109fa6581907cb51a941ef8c614b0162590ca1593ef20a6189bc91784" },
    { title: "Validated", time: "5 mins ago", status: "done", actor: "Validator Agent (0x446b...0Aae)", tx: "0x34fbc871029da9e17bca8817498cda6089e1a851b9802e1c94b7a15998a63110" },
    { title: "Settled (Paid 1.00 USDC)", time: "5 mins ago", status: "done", actor: "TaskEscrow Keeper", tx: "0xd871569102ca198bb4f72198ec4807d89163ef80112456bca971618a0bf91024" }
  ];

  const facts = [
    { field: "name", expected: "USD Coin", reported: "USD Coin", ok: true },
    { field: "symbol", expected: "USDC", reported: "USDC", ok: true },
    { field: "decimals", expected: "6", reported: "6", ok: true },
    { field: "totalSupply", expected: "1000000000000", reported: "1000000000000", ok: true },
    { field: "bytecodeSize", expected: "1840 bytes", reported: "1840 bytes", ok: true },
    { field: "owner", expected: "0x0000000000000000000000000000000000000000", reported: "None", ok: true }
  ];

  return (
    <div className="space-y-12">
      <div>
        <div className="flex items-center gap-3">
          <h1 className="text-3xl font-bold">Task #{taskId}</h1>
          <span className="bg-[var(--pass)]/10 text-[var(--pass)] text-xs font-semibold px-2.5 py-1 rounded-full mono">
            RELEASED / SETTLED
          </span>
        </div>
        <p className="text-[var(--ink-2)] text-sm mt-1">
          Escrowed verification completed on Avalanche Fuji.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left: Vertical Timeline (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[var(--surface)] p-6 rounded-[14px] border border-[var(--rule)] space-y-6">
            <h2 className="text-lg font-bold">Lifecycle Timeline</h2>

            <div className="relative border-l-2 border-[var(--pass)] ml-3 pl-6 space-y-8">
              {steps.map((s, idx) => (
                <div key={idx} className="relative">
                  <div className="absolute -left-[31px] top-0 w-4 h-4 rounded-full bg-[var(--pass)] ring-4 ring-[var(--surface)]" />
                  <div className="flex justify-between items-baseline">
                    <span className="font-semibold text-sm">{s.title}</span>
                    <span className="text-xs text-[var(--ink-2)]">{s.time}</span>
                  </div>
                  <div className="text-xs text-[var(--ink-2)] mt-1">{s.actor}</div>
                  <div className="mt-1">
                    <a
                      href={`https://testnet.snowtrace.io/tx/${s.tx}`}
                      target="_blank"
                      rel="noreferrer"
                      className="mono text-xs text-[var(--seal)] hover:underline inline-flex items-center gap-1"
                    >
                      <span>{s.tx.slice(0, 14)}...{s.tx.slice(-6)}</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Fact Comparison Table */}
          <div className="bg-[var(--surface)] p-6 rounded-[14px] border border-[var(--rule)] space-y-4">
            <h2 className="text-lg font-bold">Fact Comparison: Expected vs Reported</h2>

            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--rule)] text-xs text-[var(--ink-2)]">
                <tr>
                  <th className="pb-2">Fact</th>
                  <th className="pb-2">On-Chain Truth</th>
                  <th className="pb-2">Agent Reported</th>
                  <th className="pb-2 text-right">Verdict</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--rule)]">
                {facts.map((f) => (
                  <tr key={f.field}>
                    <td className="py-2.5 font-medium mono text-xs">{f.field}</td>
                    <td className="py-2.5 mono text-xs">{f.expected}</td>
                    <td className="py-2.5 mono text-xs">{f.reported}</td>
                    <td className="py-2.5 text-right">
                      {f.ok ? (
                        <span className="inline-flex items-center gap-1 text-[var(--pass)] text-xs font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Pass
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[var(--seal)] text-xs font-semibold">
                          <XCircle className="w-3.5 h-3.5" /> Fail
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: The Receipt (5 cols) */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <LiveReceipt />
        </div>
      </div>
    </div>
  );
}

