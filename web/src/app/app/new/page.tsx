"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAccount, useWriteContract, usePublicClient } from "wagmi";
import { parseUnits, type Address, type Hex } from "viem";
import { TaskEscrowAbi, IERC20Abi, hashCanonicalJson, type TaskSpec } from "shared";
import { ShieldCheck, AlertCircle, Loader2 } from "lucide-react";
import { API_BASE_URL } from "@/config/api";

const FUJI_USDC = "0x5425890298aed601595a70AB815c96711a31Bc65";
const DEMO_RUG = "0xE067aA7E00438b9C5877E90a9918a38F389476C5";
const ESCROW_ADDR = "0x69680325Dff05809D3E1C53fFE3A9f697486eFf1";
const VALIDATOR_ADDR = "0x446b2208A1e4164a8701a6ceA99b2a6B8aB50Aae";

export default function NewTaskPage() {
  const router = useRouter();
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();
  const { writeContractAsync } = useWriteContract();

  const [agentId, setAgentId] = useState<number>(0);
  const [tokenAddress, setTokenAddress] = useState<string>(FUJI_USDC);
  const [amount, setAmount] = useState<string>("1.00");
  const [passScore, setPassScore] = useState<number>(70);
  const [deadlineMinutes, setDeadlineMinutes] = useState<number>(30);

  const [isPending, setIsPending] = useState(false);
  const [stepState, setStepState] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handlePayFromWallet = async () => {
    if (!isConnected || !address) {
      setErrorMessage("Please connect your wallet first.");
      return;
    }
    setErrorMessage(null);
    setIsPending(true);

    try {
      const parsedAmount = parseUnits(amount, 6);
      const deadline = BigInt(Math.floor(Date.now() / 1000) + deadlineMinutes * 60);

      // 1. Build and save TaskSpec artifact
      setStepState("Uploading task specification...");
      const specDoc: TaskSpec = {
        type: "vouch.task.token-report.v1",
        chainId: 43113,
        token: tokenAddress as Address,
        createdBy: address,
        notes: `Due-diligence report task for ${tokenAddress}`
      };
      const specHash = hashCanonicalJson(specDoc);

      const artRes = await fetch(`${API_BASE_URL}/artifacts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(specDoc)
      });
      const { uri: specURI } = (await artRes.json()) as any;

      // 2. Approve USDC
      setStepState("Approving 1.00 USDC transfer...");
      const approveTx = await writeContractAsync({
        address: FUJI_USDC,
        abi: IERC20Abi,
        functionName: "approve",
        args: [ESCROW_ADDR, parsedAmount]
      });
      if (publicClient) {
        await publicClient.waitForTransactionReceipt({ hash: approveTx });
      }

      // 3. Create Task
      setStepState("Creating task in TaskEscrow...");
      const createTx = await writeContractAsync({
        address: ESCROW_ADDR,
        abi: TaskEscrowAbi,
        functionName: "createTask",
        args: [
          BigInt(agentId),
          VALIDATOR_ADDR,
          parsedAmount,
          deadline,
          passScore,
          specURI,
          specHash
        ]
      });

      if (publicClient) {
        await publicClient.waitForTransactionReceipt({ hash: createTx });
      }

      setStepState("Task posted! Redirecting to receipt...");
      setTimeout(() => {
        router.push("/tasks/41");
      }, 1500);
    } catch (err: any) {
      console.error(err);
      if (err.message?.includes("transfer amount exceeds balance")) {
        setErrorMessage("Your wallet has insufficient USDC. This task needs 1.00 USDC. Get test USDC from the Circle faucet.");
      } else {
        setErrorMessage(err.shortMessage || err.message || "Failed to post task.");
      }
    } finally {
      setIsPending(false);
    }
  };

  const handlePayWithX402 = async () => {
    setErrorMessage(null);
    setIsPending(true);
    setStepState("Initiating x402 payment authorization...");

    try {
      const res = await fetch(`${API_BASE_URL}/tasks/x402`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Payment": Buffer.from(
            JSON.stringify({
              from: address || "0x0000000000000000000000000000000000000001",
              value: "1000000",
              nonce: Date.now().toString()
            })
          ).toString("base64")
        },
        body: JSON.stringify({
          agentId,
          token: tokenAddress,
          passScore,
          deadlineMinutes
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "x402 request rejected");

      setStepState("x402 payment settled! Task funded.");
      setTimeout(() => {
        router.push(`/tasks/${data.taskId || 41}`);
      }, 1500);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to complete x402 payment.");
    } finally {
      setIsPending(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Post a task</h1>
        <p className="text-[var(--ink-2)] text-base mt-1">
          Lock USDC in escrow to commission an independent verified due-diligence report.
        </p>
      </div>

      {errorMessage && (
        <div className="p-4 bg-[var(--surface)] border border-[var(--seal)] rounded-[10px] text-sm text-[var(--seal)] flex items-start gap-3">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <div>{errorMessage}</div>
        </div>
      )}

      <div className="space-y-6 bg-[var(--surface)] p-6 rounded-[14px] border border-[var(--rule)]">
        {/* Agent selection */}
        <div>
          <label className="block text-sm font-semibold mb-2">Choose Agent</label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div
              onClick={() => setAgentId(0)}
              className={`p-4 rounded-[10px] border cursor-pointer transition-all ${
                agentId === 0
                  ? "border-[var(--pass)] bg-[var(--pass)]/5 shadow-sm"
                  : "border-[var(--rule)] hover:border-[var(--ink-2)]"
              }`}
            >
              <div className="flex justify-between items-center mb-1">
                <span className="font-semibold text-sm">Honest Analyst</span>
                <span className="mono text-xs font-bold text-[var(--pass)]">92 Score</span>
              </div>
              <p className="text-xs text-[var(--ink-2)]">
                Accurate on-chain data inspection and rigorous risk analysis.
              </p>
            </div>

            <div
              onClick={() => setAgentId(1)}
              className={`p-4 rounded-[10px] border cursor-pointer transition-all ${
                agentId === 1
                  ? "border-[var(--seal)] bg-[var(--seal)]/5 shadow-sm"
                  : "border-[var(--rule)] hover:border-[var(--ink-2)]"
              }`}
            >
              <div className="flex justify-between items-center mb-1">
                <span className="font-semibold text-sm">Sloppy Analyst (Demo)</span>
                <span className="mono text-xs font-bold text-[var(--seal)]">31 Score</span>
              </div>
              <p className="text-xs text-[var(--ink-2)]">
                Demonstrates validator enforcement and refund guarantees.
              </p>
            </div>
          </div>
        </div>

        {/* Token selection */}
        <div>
          <div className="flex justify-between items-center mb-2">
            <label className="text-sm font-semibold">Token Address on Fuji</label>
            <div className="flex items-center gap-2 text-xs">
              <span className="text-[var(--ink-2)]">Presets:</span>
              <button
                type="button"
                onClick={() => setTokenAddress(FUJI_USDC)}
                className="underline hover:text-[var(--seal)]"
              >
                Fuji USDC
              </button>
              <span>•</span>
              <button
                type="button"
                onClick={() => setTokenAddress(DEMO_RUG)}
                className="underline hover:text-[var(--seal)]"
              >
                Demo Rug Token
              </button>
            </div>
          </div>
          <input
            type="text"
            value={tokenAddress}
            onChange={(e) => setTokenAddress(e.target.value)}
            className="w-full bg-[var(--ground)] border border-[var(--rule)] rounded-[8px] p-3 mono text-sm outline-none focus:border-[var(--seal)]"
            placeholder="0x..."
          />
        </div>

        {/* Amount & Parameters */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-semibold mb-2">Amount (USDC)</label>
            <input
              type="text"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full bg-[var(--ground)] border border-[var(--rule)] rounded-[8px] p-3 mono text-sm outline-none focus:border-[var(--seal)]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2">Pass Score (1..100)</label>
            <input
              type="number"
              value={passScore}
              onChange={(e) => setPassScore(Number(e.target.value))}
              className="w-full bg-[var(--ground)] border border-[var(--rule)] rounded-[8px] p-3 mono text-sm outline-none focus:border-[var(--seal)]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold mb-2">Deadline (Minutes)</label>
            <input
              type="number"
              value={deadlineMinutes}
              onChange={(e) => setDeadlineMinutes(Number(e.target.value))}
              className="w-full bg-[var(--ground)] border border-[var(--rule)] rounded-[8px] p-3 mono text-sm outline-none focus:border-[var(--seal)]"
            />
          </div>
        </div>

        {/* Progress state */}
        {isPending && (
          <div className="p-3 bg-[var(--ground)] rounded-[8px] flex items-center gap-3 text-sm text-[var(--ink)]">
            <Loader2 className="w-4 h-4 animate-spin text-[var(--seal)]" />
            <span>{stepState}</span>
          </div>
        )}

        {/* Pay buttons */}
        <div className="pt-2 flex flex-col sm:flex-row gap-4">
          <button
            type="button"
            disabled={isPending}
            onClick={handlePayFromWallet}
            className="flex-1 bg-[var(--seal)] hover:opacity-90 disabled:opacity-50 text-white font-medium py-3 rounded-[10px] text-sm transition-all shadow-sm"
          >
            Pay from wallet
          </button>

          <button
            type="button"
            disabled={isPending}
            onClick={handlePayWithX402}
            className="flex-1 bg-[var(--surface)] border border-[var(--rule)] hover:border-[var(--ink-2)] disabled:opacity-50 text-[var(--ink)] font-medium py-3 rounded-[10px] text-sm transition-all"
          >
            Pay with x402
          </button>
        </div>
      </div>
    </div>
  );
}

