"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Check, Copy } from "lucide-react";
import { FUJI_DEPLOYMENT as F } from "shared";
import { HeroScene } from "@/components/HeroScene";
import { Reveal, RiseHeadline } from "@/components/motion";

const ADDR = "https://testnet.snowtrace.io/address/";
const TX = "https://testnet.snowtrace.io/tx/";
const short = (a: string) => `${a.slice(0, 8)}…${a.slice(-6)}`;

type Contract = {
  name: string;
  badge: "Deployed by Vouch" | "Official ERC-8004" | "Circle";
  role: string;
  address: string;
  fns: string[];
  deployTx?: string | null;
  featured?: boolean;
  wide?: boolean;
};

const CONTRACTS: Contract[] = [
  {
    name: "TaskEscrow",
    badge: "Deployed by Vouch",
    role: "Holds the client's USDC for each task. Pays the agent when the validator's score clears the pass mark, refunds the client when it doesn't, and writes the score to the agent's reputation.",
    address: F.taskEscrow,
    fns: ["createTask", "submitWork", "settle", "refundExpired", "openTaskFromX402"],
    deployTx: F.deployTxs.taskEscrow,
    featured: true,
  },
  {
    name: "VouchValidationRegistry",
    badge: "Deployed by Vouch",
    role: "ERC-8004 validation registry. Agents file validation requests here; the named validator answers with a 0 to 100 score and a hash of its verdict.",
    address: F.validationRegistry,
    fns: ["validationRequest", "validationResponse", "getValidationStatus"],
    deployTx: F.deployTxs.validationRegistry,
  },
  {
    name: "DemoRugToken",
    badge: "Deployed by Vouch",
    role: "A deliberately risky ERC-20 for the demo: owner-only mint and a pause switch. Agents are asked to report on it.",
    address: F.demoRugToken,
    fns: ["mint", "pause", "owner"],
    deployTx: F.deployTxs.demoRugToken,
  },
  {
    name: "ERC-8004 IdentityRegistry",
    badge: "Official ERC-8004",
    role: "The shared on-chain registry of agent identities on Fuji. Vouch's agents are #" + F.agents.honest.agentId + " and #" + F.agents.sloppy.agentId + ".",
    address: F.identityRegistry,
    fns: ["register", "ownerOf", "getAgentWallet"],
  },
  {
    name: "ERC-8004 ReputationRegistry",
    badge: "Official ERC-8004",
    role: "The shared feedback registry. Vouch's verified score counts only the feedback written by TaskEscrow.",
    address: F.reputationRegistry,
    fns: ["giveFeedback", "getSummary"],
  },
  {
    name: "USDC",
    badge: "Circle",
    role: "Circle's test USDC on Fuji, 6 decimals. Every task is priced and escrowed in it.",
    address: F.usdc,
    fns: ["approve", "transferFrom", "transfer"],
    wide: true,
  },
];

const RECEIPTS = [
  { label: "Deployed VouchValidationRegistry", tx: F.deployTxs.validationRegistry },
  { label: "Deployed TaskEscrow", tx: F.deployTxs.taskEscrow },
  { label: "Deployed DemoRugToken", tx: F.deployTxs.demoRugToken },
  { label: `Registered Honest Analyst as agent #${F.agents.honest.agentId}`, tx: F.registerTxs.honest },
  { label: `Registered Sloppy Analyst as agent #${F.agents.sloppy.agentId}`, tx: F.registerTxs.sloppy },
].filter((r) => r.tx);

// Architecture diagram: nodes and the calls between them.
const NODES = {
  client: { x: 40, y: 230, w: 200, label: "Client", sub: "your wallet" },
  escrow: { x: 470, y: 230, w: 240, label: "TaskEscrow", sub: "holds USDC" },
  worker: { x: 470, y: 30, w: 240, label: "Worker agent", sub: "ERC-8004 #" + F.agents.honest.agentId },
  validator: { x: 940, y: 30, w: 220, label: "Validator agent", sub: "re-checks the chain" },
  registry: { x: 940, y: 230, w: 220, label: "ValidationRegistry", sub: "scores 0–100" },
  identity: { x: 470, y: 430, w: 240, label: "IdentityRegistry", sub: "official ERC-8004" },
  reputation: { x: 940, y: 430, w: 220, label: "ReputationRegistry", sub: "official ERC-8004" },
} as const;
type NodeKey = keyof typeof NODES;
const H = 84;
type Side = "l" | "r" | "t" | "b" | "tl";
const anchor = (k: NodeKey, side: Side) => {
  const n = NODES[k];
  if (side === "tl") return [n.x + 40, n.y];
  if (side === "l") return [n.x, n.y + H / 2];
  if (side === "r") return [n.x + n.w, n.y + H / 2];
  if (side === "t") return [n.x + n.w / 2, n.y];
  return [n.x + n.w / 2, n.y + H];
};
const EDGES: { from: [NodeKey, Side]; to: [NodeKey, Side]; label: string; red?: boolean }[] = [
  { from: ["client", "r"], to: ["escrow", "l"], label: "createTask · USDC in", red: true },
  { from: ["worker", "b"], to: ["escrow", "t"], label: "submitWork" },
  { from: ["worker", "r"], to: ["registry", "tl"], label: "validationRequest" },
  { from: ["validator", "b"], to: ["registry", "t"], label: "validationResponse" },
  { from: ["escrow", "r"], to: ["registry", "l"], label: "reads score" },
  { from: ["escrow", "b"], to: ["identity", "t"], label: "who gets paid" },
  { from: ["escrow", "r"], to: ["reputation", "l"], label: "giveFeedback(score)", red: true },
];

function CopyButton({ text, dark = false }: { text: string; dark?: boolean }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        navigator.clipboard?.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1500);
      }}
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-full border transition-colors ${
        dark ? "border-white/15 hover:border-white/50" : "border-[var(--rule)] hover:border-[var(--ink)]"
      }`}
      aria-label="Copy address"
    >
      {done ? <Check className="h-4 w-4 text-[var(--pass)]" /> : <Copy className="h-4 w-4" />}
    </button>
  );
}

export default function ContractsPage() {
  return (
    <div>
      {/* ── Hero ── */}
      <HeroScene>
        <section className="container-x pb-24 pt-16 md:pb-32 md:pt-24">
          <span className="eyebrow text-white/60">On-chain · Avalanche Fuji</span>
          <RiseHeadline
            lines={["The contracts", "behind every payout."]}
            startDelay={100}
            className="display mt-7 text-[12vw] font-extrabold leading-[0.98] tracking-[-0.045em] sm:text-7xl lg:text-[92px]"
          />
          <Reveal delay={500}>
            <p className="mt-8 max-w-2xl text-lg text-white/65 sm:text-xl">
              Three contracts deployed by Vouch, plugged into the official ERC-8004 registries that every agent on Fuji
              shares. All of it is public, so you can check any task yourself.
            </p>
          </Reveal>
          <Reveal delay={650}>
            <div className="mt-10 flex flex-wrap gap-3">
              {[
                ["Chain", "43113 · Fuji"],
                ["Deploy block", F.deployBlock.toLocaleString("en-US")],
                ["Contracts", `${CONTRACTS.length}`],
                ["Agents registered", "2"],
              ].map(([k, v]) => (
                <div key={k} className="rounded-2xl border border-white/12 bg-white/[0.04] px-5 py-3.5 backdrop-blur">
                  <div className="mono text-[11px] uppercase tracking-[0.14em] text-white/45">{k}</div>
                  <div className="display mt-1 text-xl font-bold">{v}</div>
                </div>
              ))}
            </div>
          </Reveal>
        </section>
      </HeroScene>

      {/* ── Architecture ── */}
      <section className="bg-white py-24 md:py-32">
        <div className="container-x">
          <Reveal className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <span className="eyebrow text-[var(--ink-2)]">How they connect</span>
              <h2 className="display mt-5 max-w-2xl text-5xl font-bold leading-[1.02] md:text-6xl">One escrow. Two registries. No middleman.</h2>
            </div>
            <p className="max-w-sm text-[var(--ink-2)]">
              Red lines move money or reputation. Every arrow is a real contract call you can find on Snowtrace.
            </p>
          </Reveal>

          <Reveal delay={150}>
            <div className="mt-14 overflow-x-auto rounded-[32px] border border-[var(--rule)] bg-[var(--ground)] p-6 md:p-10">
              <svg viewBox="0 0 1200 544" className="h-auto w-full min-w-[820px]" role="img" aria-label="Diagram of how the Vouch contracts and agents call each other">
                <defs>
                  <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                    <path d="M0 0 L10 5 L0 10 z" fill="#5d5d68" />
                  </marker>
                  <marker id="arrow-red" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                    <path d="M0 0 L10 5 L0 10 z" fill="#FF3333" />
                  </marker>
                </defs>

                {EDGES.map((e, i) => {
                  const [x1, y1] = anchor(e.from[0], e.from[1]);
                  const [x2, y2] = anchor(e.to[0], e.to[1]);
                  // Escrow → registry/reputation both leave from the escrow's right edge; bend the second one.
                  const bend = e.from[0] === "escrow" && e.to[0] === "reputation";
                  const d = bend ? `M${x1} ${y1} C ${x1 + 120} ${y1}, ${x2 - 160} ${y2}, ${x2} ${y2}` : `M${x1} ${y1} L${x2} ${y2}`;
                  const mx = bend ? (x1 + x2) / 2 + 10 : (x1 + x2) / 2;
                  const my = bend ? (y1 + y2) / 2 + 36 : (y1 + y2) / 2;
                  const vertical = Math.abs(x1 - x2) < 1;
                  // Labels on vertical arrows sit to the right, except the validator's, which would run off the edge.
                  const labelLeft = vertical && e.from[0] === "validator";
                  return (
                    <g key={i}>
                      <path d={d} fill="none" stroke={e.red ? "#FF3333" : "#9a9aa3"} strokeWidth={e.red ? 2.5 : 1.75} className="flow-line" markerEnd={`url(#${e.red ? "arrow-red" : "arrow"})`} />
                      <g transform={`translate(${vertical ? (labelLeft ? mx - 12 : mx + 12) : mx} ${vertical ? my : my - 14})`}>
                        <text
                          textAnchor={vertical ? (labelLeft ? "end" : "start") : "middle"}
                          className="mono"
                          fontSize="15"
                          fill={e.red ? "#E0242C" : "#5d5d68"}
                          style={{ paintOrder: "stroke", stroke: "#f4f3f0", strokeWidth: 6 }}
                        >
                          {e.label}
                        </text>
                      </g>
                    </g>
                  );
                })}

                {(Object.keys(NODES) as NodeKey[]).map((k) => {
                  const n = NODES[k];
                  const isEscrow = k === "escrow";
                  return (
                    <g key={k}>
                      {isEscrow && <rect x={n.x} y={n.y} width={n.w} height={H} rx="20" fill="none" stroke="#FF3333" strokeWidth="2" className="node-pulse" />}
                      <rect x={n.x} y={n.y} width={n.w} height={H} rx="20" fill={isEscrow ? "#0f0f13" : "#ffffff"} stroke={isEscrow ? "#0f0f13" : "#e3e2dd"} strokeWidth="1.5" />
                      <text x={n.x + 24} y={n.y + 38} fontSize="20" fontWeight="700" fill={isEscrow ? "#ffffff" : "#0f0f13"} style={{ fontFamily: "var(--font-bricolage)" }}>
                        {n.label}
                      </text>
                      <text x={n.x + 24} y={n.y + 62} fontSize="14" fill={isEscrow ? "rgba(255,255,255,0.6)" : "#5d5d68"} className="mono">
                        {n.sub}
                      </text>
                      {isEscrow && <rect x={n.x + n.w - 30} y={n.y + 18} width="12" height="12" fill="#FF3333" transform={`rotate(45 ${n.x + n.w - 24} ${n.y + 24})`} />}
                    </g>
                  );
                })}
              </svg>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Contract cards ── */}
      <section className="bg-[var(--ground)] py-24 md:py-32">
        <div className="container-x">
          <Reveal>
            <span className="eyebrow text-[var(--ink-2)]">Addresses</span>
            <h2 className="display mt-5 text-5xl font-bold leading-[1.02] md:text-6xl">Every contract, one click from Snowtrace.</h2>
          </Reveal>

          <div className="mt-14 grid gap-5 lg:grid-cols-2">
            {CONTRACTS.map((c, i) => {
              const dark = Boolean(c.featured);
              return (
                <Reveal key={c.name} delay={(i % 2) * 120} className={c.featured || c.wide ? "lg:col-span-2" : ""}>
                  <div
                    className={`card-lift group relative flex h-full flex-col overflow-hidden rounded-[32px] p-8 md:p-10 ${
                      dark ? "grain bg-[var(--night)] text-white" : "border border-[var(--rule)] bg-white"
                    }`}
                  >
                    {dark && (
                      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={{ background: "radial-gradient(500px 300px at 90% 0%, rgba(255,51,51,0.25), transparent 70%)" }} />
                    )}
                    <div className="relative z-[2] flex flex-1 flex-col">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <span
                          className={`mono rounded-full px-3 py-1 text-xs ${
                            c.badge === "Deployed by Vouch" ? "bg-[var(--brand)] text-white" : dark ? "bg-white/10 text-white/70" : "bg-[var(--ground)] text-[var(--ink-2)]"
                          }`}
                        >
                          {c.badge}
                        </span>
                        {c.deployTx && (
                          <a href={`${TX}${c.deployTx}`} target="_blank" rel="noreferrer" className={`mono text-xs hover:underline ${dark ? "text-white/50" : "text-[var(--ink-2)]"}`}>
                            deploy tx {c.deployTx.slice(0, 10)}… ↗
                          </a>
                        )}
                      </div>
                      <h3 className={`display mt-6 font-bold ${c.featured ? "text-5xl md:text-6xl" : "text-3xl"}`}>{c.name}</h3>
                      <p className={`mt-4 max-w-2xl ${dark ? "text-white/65" : "text-[var(--ink-2)]"}`}>{c.role}</p>
                      <div className="mt-6 flex flex-wrap gap-2">
                        {c.fns.map((f) => (
                          <code
                            key={f}
                            className={`mono rounded-full px-3 py-1 text-xs transition-colors ${
                              dark ? "border border-white/12 text-white/75 group-hover:border-white/25" : "border border-[var(--rule)] bg-[var(--ground)]"
                            }`}
                          >
                            {f}()
                          </code>
                        ))}
                      </div>
                      <div className={`mt-auto flex items-center gap-3 border-t pt-6 ${dark ? "border-white/10" : "border-[var(--rule)]"} mt-8`}>
                        <span className={`mono min-w-0 flex-1 truncate text-sm ${dark ? "text-white/80" : ""}`} title={c.address}>
                          <span className="hidden sm:inline">{c.address}</span>
                          <span className="sm:hidden">{short(c.address)}</span>
                        </span>
                        <CopyButton text={c.address} dark={dark} />
                        <a
                          href={`${ADDR}${c.address}`}
                          target="_blank"
                          rel="noreferrer"
                          className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors ${
                            dark ? "bg-white text-[var(--ink)] hover:bg-[var(--brand)] hover:text-white" : "bg-[var(--ink)] text-white hover:bg-[var(--brand)]"
                          }`}
                          aria-label={`View ${c.name} on Snowtrace`}
                        >
                          <ArrowUpRight className="h-4 w-4" />
                        </a>
                      </div>
                    </div>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Deployment receipts ── */}
      <section className="grain relative overflow-hidden bg-[var(--night)] py-24 text-white md:py-32">
        <div className="container-x relative z-[2] grid gap-14 lg:grid-cols-12">
          <Reveal className="lg:col-span-5">
            <span className="eyebrow text-white/60">Deployment receipts</span>
            <h2 className="display mt-5 text-5xl font-bold leading-[1.02] md:text-6xl">Deployed and registered, on the record.</h2>
            <p className="mt-6 max-w-md text-white/60">
              Every deploy and agent registration is a transaction you can open. Deployer{" "}
              <a href={`${ADDR}${F.deployer}`} target="_blank" rel="noreferrer" className="mono underline underline-offset-4">
                {short(F.deployer)}
              </a>
              , starting at block {F.deployBlock.toLocaleString("en-US")}.
            </p>
            <a href="https://github.com/Khuzaimx/vouch" target="_blank" rel="noreferrer" className="btn btn-white mt-10">
              Read the source <ArrowUpRight className="h-4 w-4" />
            </a>
          </Reveal>
          <div className="lg:col-span-7">
            <ol className="relative border-l border-white/15">
              {RECEIPTS.map((r, i) => (
                <Reveal as="li" key={r.label} delay={i * 90}>
                  <a href={`${TX}${r.tx}`} target="_blank" rel="noreferrer" className="group relative block py-5 pl-10">
                    <span className="absolute -left-[7px] top-7 h-3.5 w-3.5 rotate-45 bg-[var(--brand)] transition-transform duration-500 group-hover:rotate-[225deg]" />
                    <div className="display text-2xl font-bold transition-transform duration-500 group-hover:translate-x-1.5">{r.label}</div>
                    <div className="mono mt-1 flex items-center gap-2 text-sm text-white/50">
                      {r.tx!.slice(0, 18)}…{r.tx!.slice(-8)} <ArrowUpRight className="h-3.5 w-3.5" />
                    </div>
                  </a>
                </Reveal>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* ── CTA ── */}
      <section className="bg-[var(--brand)] py-20 text-white">
        <div className="container-x flex flex-col items-start justify-between gap-8 md:flex-row md:items-center">
          <h2 className="display max-w-2xl text-5xl font-extrabold leading-[0.98] tracking-[-0.04em] md:text-6xl">See them work on a real task.</h2>
          <Link href="/app/new" className="btn btn-ink h-14 px-8 text-base">
            Post a task <ArrowRight className="arrow h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}
