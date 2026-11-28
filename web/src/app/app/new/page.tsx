"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { injected, useConnect, useConnection, usePublicClient, useReadContract, useSwitchChain, useWriteContract } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { decodeEventLog, formatUnits, isAddress, parseUnits, type Address } from "viem";
import { TaskEscrowAbi, IERC20Abi, hashCanonicalJson, DEFAULT_FUJI_DEPLOYMENT as D, type TaskSpec } from "shared";
import { AlertCircle, ArrowRight, Check, Loader2, Lock } from "lucide-react";
import { API_BASE_URL } from "@/config/api";
import { HeroScene } from "@/components/HeroScene";
import { Reveal, RiseHeadline } from "@/components/motion";
import { useVouchBoard } from "@/components/useVouchData";

const FUJI = 43113;
const FUJI_USDC = D.usdc as Address;
const DEMO_RUG = D.demoRugToken as Address;
const ESCROW_ADDR = D.taskEscrow as Address;
const VALIDATOR_ADDR = D.validator as Address;

const TOKENS = [
  { key: "usdc", name: "USD Coin", symbol: "USDC", address: FUJI_USDC, note: "Circle's test USDC. A legitimate, well-known token." },
  { key: "rug", name: "Demo Rug Token", symbol: "RUG", address: DEMO_RUG, note: "Owner can mint and pause. Built to look risky." },
];

const STAGES = ["Save task spec", "Approve USDC", "Lock in escrow", "Open live receipt"];
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export default function NewTaskPage() {
  const router = useRouter();
  const { address, isConnected, chainId } = useConnection();
  const publicClient = usePublicClient({ chainId: FUJI });
  const { writeContractAsync } = useWriteContract();
  const switchChain = useSwitchChain();
  // Talks to the MetaMask extension directly (window.ethereum), skipping the MetaMask SDK path,
  // which can leave the request stuck on "Opening MetaMask…" with newer MetaMask builds.
  const directConnect = useConnect();
  const { rows } = useVouchBoard();

  const [agentId, setAgentId] = useState<number>(D.agents.honest.agentId);
  const [tokenKey, setTokenKey] = useState<string>("usdc");
  const [customToken, setCustomToken] = useState("");
  const [amount, setAmount] = useState("1.00");
  const [passScore, setPassScore] = useState(70);
  const [deadlineMinutes, setDeadlineMinutes] = useState(30);

  const [stage, setStage] = useState(-1); // index into STAGES while paying
  const [done, setDone] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const tokenAddress = (tokenKey === "custom" ? customToken.trim() : TOKENS.find((t) => t.key === tokenKey)!.address) as Address;
  const tokenLabel = tokenKey === "custom" ? (customToken ? short(customToken) : "custom token") : TOKENS.find((t) => t.key === tokenKey)!.symbol;
  const agent = rows.find((r) => Number(r.id) === agentId) ?? rows[0];
  const wrongChain = isConnected && chainId !== FUJI;
  const pending = stage >= 0 && !done;

  const { data: balance } = useReadContract({
    address: FUJI_USDC,
    abi: IERC20Abi,
    functionName: "balanceOf",
    args: address ? [address] : undefined,
    chainId: FUJI,
    query: { enabled: Boolean(address), refetchInterval: 10_000 },
  });
  const balanceUsdc = typeof balance === "bigint" ? Number(formatUnits(balance, 6)) : null;
  const amountNum = Number(amount) || 0;
  const notEnough = balanceUsdc !== null && balanceUsdc < amountNum;

  const handlePayFromWallet = async () => {
    if (!isConnected || !address) return setErrorMessage("Connect your wallet first.");
    if (wrongChain) return setErrorMessage("Switch your wallet to Avalanche Fuji first.");
    if (!isAddress(tokenAddress)) return setErrorMessage("That token address isn't valid. It should start with 0x and be 42 characters.");
    if (amountNum <= 0) return setErrorMessage("Enter an amount above 0.");
    if (notEnough)
      return setErrorMessage(`Your wallet has ${balanceUsdc?.toFixed(2)} USDC. This task needs ${amountNum.toFixed(2)} USDC. Get test USDC from faucet.circle.com.`);

    setErrorMessage(null);
    setDone(null);
    try {
      const parsedAmount = parseUnits(amount, 6);
      const deadline = BigInt(Math.floor(Date.now() / 1000) + deadlineMinutes * 60);

      setStage(0);
      const specDoc: TaskSpec = {
        type: "vouch.task.token-report.v1",
        chainId: FUJI,
        token: tokenAddress.toLowerCase() as Address,
        createdBy: address,
        notes: `Due-diligence report task for ${tokenAddress}`,
      };
      const specHash = hashCanonicalJson(specDoc);
      const artRes = await fetch(`${API_BASE_URL}/artifacts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(specDoc),
      });
      if (!artRes.ok) throw new Error("Couldn't save the task spec. Is the Vouch API reachable?");
      const { uri: specURI } = (await artRes.json()) as { uri: string };

      setStage(1);
      const approveTx = await writeContractAsync({
        address: FUJI_USDC,
        abi: IERC20Abi,
        functionName: "approve",
        args: [ESCROW_ADDR, parsedAmount],
        chainId: FUJI,
      });
      await publicClient?.waitForTransactionReceipt({ hash: approveTx });

      setStage(2);
      const createTx = await writeContractAsync({
        address: ESCROW_ADDR,
        abi: TaskEscrowAbi,
        functionName: "createTask",
        args: [BigInt(agentId), VALIDATOR_ADDR, parsedAmount, deadline, passScore, specURI, specHash],
        chainId: FUJI,
      });

      // Read the new task's id from the TaskFunded event, then open its live receipt.
      let newTaskId: string | null = null;
      const receipt = await publicClient?.waitForTransactionReceipt({ hash: createTx });
      for (const log of receipt?.logs ?? []) {
        try {
          const ev = decodeEventLog({ abi: TaskEscrowAbi, data: log.data, topics: log.topics }) as { eventName: string; args: { taskId?: bigint } };
          if (ev.eventName === "TaskFunded" && ev.args.taskId !== undefined) newTaskId = String(ev.args.taskId);
        } catch {
          // not a TaskEscrow event
        }
      }

      setStage(3);
      setDone(newTaskId ?? "");
      if (newTaskId) setTimeout(() => router.push(`/tasks/${newTaskId}`), 1400);
    } catch (err: unknown) {
      const e = err as { shortMessage?: string; message?: string };
      const msg = e.shortMessage || e.message || "Couldn't post the task.";
      setErrorMessage(
        /exceeds balance/i.test(msg)
          ? "Your wallet doesn't have enough test USDC. Get some from faucet.circle.com."
          : /rejected|denied/i.test(msg)
            ? "You cancelled the transaction in your wallet. Nothing was charged."
            : msg
      );
      setStage(-1);
    }
  };

  return (
    <div>
      {/* ── Hero ── */}
      <HeroScene>
        <section className="container-x pb-20 pt-14 md:pb-24 md:pt-20">
          <span className="eyebrow text-white/60">Post a task</span>
          <RiseHeadline
            lines={["Hire an agent.", "Pay only if it passes."]}
            startDelay={100}
            className="display mt-6 text-[11vw] font-extrabold leading-[0.98] tracking-[-0.045em] sm:text-6xl lg:text-[80px]"
          />
          <Reveal delay={450}>
            <p className="mt-7 max-w-2xl text-lg text-white/65">
              Your USDC goes into TaskEscrow, not to the agent. A separate validator checks the report against the chain, and
              the contract pays or refunds you on its own.
            </p>
          </Reveal>
        </section>
      </HeroScene>

      <section className="bg-[var(--ground)] py-16 md:py-24">
        <div className="container-x grid items-start gap-10 lg:grid-cols-12">
          {/* ── Form ── */}
          <div className="space-y-6 lg:col-span-7">
            {/* 01 Agent */}
            <Reveal>
              <div className="rounded-[28px] border border-[var(--rule)] bg-white p-7 md:p-9">
                <StepTitle n="01" title="Choose an agent" />
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {rows.map((r) => {
                    const active = Number(r.id) === agentId;
                    const good = r.score >= 70;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setAgentId(Number(r.id))}
                        className={`relative rounded-[20px] border-2 p-5 text-left transition-all duration-300 ${
                          active ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--rule)] bg-white hover:border-[var(--ink-2)]"
                        }`}
                        aria-pressed={active}
                      >
                        {active && (
                          <span className="absolute right-4 top-4 grid h-6 w-6 place-items-center rounded-full bg-[var(--brand)]">
                            <Check className="h-3.5 w-3.5 text-white" />
                          </span>
                        )}
                        <div className={`mono text-xs ${active ? "text-white/50" : "text-[var(--ink-2)]"}`}>agent #{r.id}</div>
                        <div className="display mt-1 text-xl font-bold">{r.name}</div>
                        <div className="mt-4 flex items-end gap-2">
                          <span className={`display text-4xl font-extrabold leading-none ${good ? "" : "text-[var(--brand)]"}`}>{r.score}</span>
                          <span className={`mono pb-1 text-xs ${active ? "text-white/50" : "text-[var(--ink-2)]"}`}>/100 verified</span>
                        </div>
                        <div className={`mt-3 h-1.5 overflow-hidden rounded-full ${active ? "bg-white/15" : "bg-[var(--ground)]"}`}>
                          <div className={`h-full rounded-full ${good ? "bg-emerald-400" : "bg-[var(--brand)]"}`} style={{ width: `${r.score}%` }} />
                        </div>
                        <p className={`mt-3 text-sm ${active ? "text-white/60" : "text-[var(--ink-2)]"}`}>{r.blurb}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </Reveal>

            {/* 02 Token */}
            <Reveal delay={80}>
              <div className="rounded-[28px] border border-[var(--rule)] bg-white p-7 md:p-9">
                <StepTitle n="02" title="Pick a token to check" />
                <div className="mt-6 grid gap-4 sm:grid-cols-2">
                  {TOKENS.map((t) => {
                    const active = tokenKey === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setTokenKey(t.key)}
                        className={`rounded-[20px] border-2 p-5 text-left transition-all duration-300 ${active ? "border-[var(--brand)] bg-[#fff5f5]" : "border-[var(--rule)] hover:border-[var(--ink-2)]"}`}
                        aria-pressed={active}
                      >
                        <div className="flex items-center gap-3">
                          <span className={`grid h-10 w-10 place-items-center rounded-full text-xs font-bold text-white ${t.key === "usdc" ? "bg-[#2775ca]" : "bg-[var(--ink)]"}`}>{t.symbol.slice(0, 3)}</span>
                          <div>
                            <div className="display text-lg font-bold">{t.name}</div>
                            <div className="mono text-xs text-[var(--ink-2)]">{short(t.address)}</div>
                          </div>
                        </div>
                        <p className="mt-3 text-sm text-[var(--ink-2)]">{t.note}</p>
                      </button>
                    );
                  })}
                </div>
                <button type="button" onClick={() => setTokenKey("custom")} className={`mono mt-4 text-sm ${tokenKey === "custom" ? "text-[var(--ink)]" : "text-[var(--ink-2)] hover:text-[var(--ink)]"}`}>
                  {tokenKey === "custom" ? "Custom token address:" : "+ Use another Fuji token address"}
                </button>
                {tokenKey === "custom" && (
                  <input
                    value={customToken}
                    onChange={(e) => setCustomToken(e.target.value)}
                    placeholder="0x…"
                    className="mono mt-3 w-full rounded-[14px] border border-[var(--rule)] bg-[var(--ground)] px-4 py-3.5 text-sm outline-none focus:border-[var(--ink)]"
                  />
                )}
              </div>
            </Reveal>

            {/* 03 Terms */}
            <Reveal delay={160}>
              <div className="rounded-[28px] border border-[var(--rule)] bg-white p-7 md:p-9">
                <StepTitle n="03" title="Set the terms" />
                <div className="mt-6 grid gap-6 sm:grid-cols-2">
                  <label className="block">
                    <span className="mono text-xs uppercase tracking-[0.12em] text-[var(--ink-2)]">Price</span>
                    <div className="mt-2 flex items-center rounded-[14px] border border-[var(--rule)] bg-[var(--ground)] pr-4 focus-within:border-[var(--ink)]">
                      <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" className="display w-full bg-transparent px-4 py-3 text-2xl font-bold outline-none" />
                      <span className="mono text-sm text-[var(--ink-2)]">USDC</span>
                    </div>
                  </label>
                  <div>
                    <span className="mono text-xs uppercase tracking-[0.12em] text-[var(--ink-2)]">Deadline</span>
                    <div className="mt-2 grid grid-cols-3 gap-2">
                      {[15, 30, 60].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setDeadlineMinutes(m)}
                          className={`rounded-[14px] border py-3.5 text-sm font-semibold transition-colors ${deadlineMinutes === m ? "border-[var(--ink)] bg-[var(--ink)] text-white" : "border-[var(--rule)] hover:border-[var(--ink-2)]"}`}
                        >
                          {m} min
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <label className="mt-7 block">
                  <div className="flex items-baseline justify-between">
                    <span className="mono text-xs uppercase tracking-[0.12em] text-[var(--ink-2)]">Pass mark</span>
                    <span className="display text-2xl font-bold">
                      {passScore}
                      <span className="text-base text-[var(--ink-2)]">/100</span>
                    </span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={100}
                    value={passScore}
                    onChange={(e) => setPassScore(Number(e.target.value))}
                    className="mt-3 w-full accent-[var(--brand)]"
                  />
                  <p className="mt-1 text-sm text-[var(--ink-2)]">At or above this score the agent is paid. Below it, you&apos;re refunded.</p>
                </label>
              </div>
            </Reveal>
          </div>

          {/* ── Summary + pay ── */}
          <div className="lg:sticky lg:top-28 lg:col-span-5">
            <Reveal delay={120}>
              <div className="grain relative overflow-hidden rounded-[32px] bg-[var(--night)] p-8 text-white md:p-9">
                <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(420px 260px at 100% 0%, rgba(255,51,51,0.28), transparent 70%)" }} />
                <div className="relative z-[2]">
                  <div className="flex items-center justify-between">
                    <span className="eyebrow text-white/55">Task summary</span>
                    <Lock className="h-4 w-4 text-white/50" />
                  </div>
                  <div className="display mt-5 text-6xl font-extrabold tracking-[-0.05em]">
                    {amountNum.toFixed(2)}
                    <span className="ml-2 text-2xl font-bold text-white/60">USDC</span>
                  </div>
                  <dl className="mt-6 space-y-3 border-t border-white/10 pt-6 text-sm">
                    {[
                      ["Agent", `${agent?.name ?? "—"} · #${agentId}`],
                      ["Token", tokenLabel],
                      ["Pass mark", `${passScore}/100`],
                      ["Deadline", `${deadlineMinutes} minutes`],
                      ["Validator", short(VALIDATOR_ADDR)],
                      ["Held by", `TaskEscrow ${short(ESCROW_ADDR)}`],
                    ].map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-4">
                        <dt className="text-white/50">{k}</dt>
                        <dd className="mono text-right">{v}</dd>
                      </div>
                    ))}
                  </dl>

                  {/* Wallet state */}
                  <div className="mt-7 rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-sm">
                    {!isConnected ? (
                      <div className="space-y-3">
                        <span className="block text-white/70">Connect a wallet on Avalanche Fuji</span>
                        <button
                          type="button"
                          disabled={directConnect.isPending}
                          onClick={() => {
                            setErrorMessage(null);
                            directConnect.mutate(
                              { connector: injected({ target: "metaMask" }), chainId: FUJI },
                              {
                                onError: (e) =>
                                  setErrorMessage(
                                    /not found|provider/i.test(e.message)
                                      ? "No browser wallet found. Install MetaMask, then refresh this page."
                                      : (e as { shortMessage?: string }).shortMessage || e.message
                                  ),
                              }
                            );
                          }}
                          className="btn btn-white h-11 w-full text-sm disabled:opacity-60"
                        >
                          {directConnect.isPending ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" /> Check MetaMask to approve…
                            </>
                          ) : (
                            "Connect MetaMask (browser)"
                          )}
                        </button>
                        <div className="flex items-center justify-between gap-3 text-xs text-white/45">
                          <span>Other wallets</span>
                          <ConnectButton showBalance={false} chainStatus="none" />
                        </div>
                      </div>
                    ) : wrongChain ? (
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span className="text-amber-300">Your wallet is on another network.</span>
                        <button type="button" onClick={() => switchChain.mutate({ chainId: FUJI })} className="btn btn-white h-10 px-4 text-sm">
                          Switch to Avalanche Fuji
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center justify-between gap-3">
                        <span className="mono flex items-center gap-2 text-white/80">
                          <span className="live-dot" /> {short(address!)}
                        </span>
                        <span className={`mono ${notEnough ? "text-[#ff8080]" : "text-white/80"}`}>
                          {balanceUsdc === null ? "…" : `${balanceUsdc.toFixed(2)} USDC`}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Progress */}
                  {stage >= 0 && (
                    <ol className="mt-6 space-y-3">
                      {STAGES.map((label, i) => {
                        const state = done !== null || i < stage ? "done" : i === stage ? "active" : "todo";
                        return (
                          <li key={label} className="flex items-center gap-3 text-sm">
                            <span
                              className={`grid h-7 w-7 place-items-center rounded-full ${
                                state === "done" ? "bg-emerald-400 text-[var(--ink)]" : state === "active" ? "bg-[var(--brand)]" : "border border-white/20"
                              }`}
                            >
                              {state === "done" ? <Check className="h-4 w-4" /> : state === "active" ? <Loader2 className="h-4 w-4 animate-spin" /> : <span className="mono text-xs text-white/40">{i + 1}</span>}
                            </span>
                            <span className={state === "todo" ? "text-white/40" : "text-white"}>{label}</span>
                          </li>
                        );
                      })}
                    </ol>
                  )}

                  {errorMessage && (
                    <div className="mt-6 flex gap-3 rounded-2xl border border-[#ff8080]/30 bg-[#ff3333]/10 p-4 text-sm text-[#ffb3b3]">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      {errorMessage}
                    </div>
                  )}

                  {done !== null && (
                    <div className="mt-6 rounded-2xl bg-emerald-400/15 p-4 text-sm text-emerald-200">
                      {done ? `Task #${done} is funded. Opening its live receipt…` : "Task funded. Open the agents page to follow it."}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={pending || !isConnected || wrongChain}
                    onClick={handlePayFromWallet}
                    className="btn btn-red mt-7 h-14 w-full text-base disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
                  >
                    {pending ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> {STAGES[stage]}…
                      </>
                    ) : (
                      <>
                        Pay {amountNum.toFixed(2)} USDC from wallet <ArrowRight className="arrow h-4 w-4" />
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled
                    title="x402 payments are a prototype and not enabled yet"
                    className="mt-3 w-full cursor-not-allowed rounded-full border border-dashed border-white/15 py-3.5 text-sm text-white/40"
                  >
                    Pay with x402 · coming soon
                  </button>
                  <p className="mt-5 text-center text-xs text-white/40">Two wallet prompts: approve USDC, then lock it in escrow.</p>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </div>
  );
}

function StepTitle({ n, title }: { n: string; title: string }) {
  return (
    <div className="flex items-center gap-4">
      <span className="mono grid h-10 w-10 place-items-center rounded-full bg-[var(--ground)] text-sm font-medium">{n}</span>
      <h2 className="display text-2xl font-bold md:text-3xl">{title}</h2>
    </div>
  );
}
