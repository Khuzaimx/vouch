"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Check, Clock, Loader2, X as XIcon } from "lucide-react";
import { DEFAULT_FUJI_DEPLOYMENT as D } from "shared";
import { API_BASE_URL } from "@/config/api";
import { LiveReceipt, type ReceiptData } from "@/components/LiveReceipt";
import { Reveal } from "@/components/motion";

type TaskEvent = { event_name: string; block_number: string; tx_hash: string; payload: Record<string, any> };
type Verdict = {
  final: number;
  capped: boolean;
  factsScore: number;
  rubricScore: number;
  rubricReasons: string[];
  model: string;
  checkedAtBlock: number;
  factsChecked: { field: string; expected: unknown; got: unknown; ok: boolean }[];
};
type Task = {
  task_id: string;
  client: string;
  validator: string;
  agent_id: string;
  amount: string;
  pass_score: number;
  status: string;
  spec_uri: string;
  result_uri: string | null;
  events: TaskEvent[];
  verdict: Verdict | null;
};
type Report = { analysis?: { summary: string; risks: { level: string; note: string }[] }; readAtBlock?: number };

const TX = "https://testnet.snowtrace.io/tx/";
const ADDR = "https://testnet.snowtrace.io/address/";
const short = (a: string) => (a ? `${a.slice(0, 6)}…${a.slice(-4)}` : "");
const agentName = (id: string) =>
  String(D.agents.honest.agentId) === id ? "Honest Analyst" : String(D.agents.sloppy.agentId) === id ? "Sloppy Analyst (Demo)" : `Agent #${id}`;
const usdc = (raw: string) => `${(Number(raw) / 1e6).toFixed(2)} USDC`;
const fmt = (v: unknown) => (v === null || v === undefined || v === "" ? "none" : String(v));

const STATUS_STYLE: Record<string, string> = {
  Funded: "bg-amber-100 text-amber-800",
  Submitted: "bg-amber-100 text-amber-800",
  Released: "bg-emerald-100 text-emerald-800",
  Refunded: "bg-[#ffe4e4] text-[var(--seal)]",
  Expired: "bg-[#ffe4e4] text-[var(--seal)]",
};

// What each party is doing while a step is in progress. The page cycles through these so the wait never looks frozen.
const WORKING: Record<number, (agent: string) => string[]> = {
  0: () => ["Locking USDC in the escrow contract", "Waiting for Avalanche to confirm the deposit"],
  1: (agent) => [
    `${agent} picked up the task`,
    "Reading the token's data from Avalanche",
    "Checking the owner and proxy settings",
    "Writing the risk report with AI",
    "Saving the report and its fingerprint",
    "Submitting the work on-chain",
  ],
  2: () => [
    "Validator is re-reading the token from the chain",
    "Comparing each fact in the report to the chain",
    "Grading the analysis with AI",
    "Posting the score to the validation registry",
  ],
  3: () => ["Keeper is calling settle() on the escrow", "Moving the USDC", "Writing the score to the agent's ERC-8004 reputation"],
};

/** Rotating status line with animated dots and an elapsed-time counter. */
function WorkingLine({ messages }: { messages: string[] }) {
  // Mounts when its step becomes active, so the counter starts there.
  const [since] = useState(() => Date.now());
  const [now, setNow] = useState(since);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const elapsed = Math.max(0, Math.floor((now - since) / 1000));
  // Walk through the messages, then stay on the last one until the step completes.
  const msg = messages[Math.min(messages.length - 1, Math.floor(elapsed / 4))];
  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
      <span key={msg} className="working-msg text-[var(--ink)]">
        {msg}
        <span className="working-dots" aria-hidden="true">
          <span>.</span>
          <span>.</span>
          <span>.</span>
        </span>
      </span>
      <span className="mono rounded-full bg-[var(--ground)] px-2.5 py-0.5 text-xs text-[var(--ink-2)]">{elapsed}s</span>
    </div>
  );
}

export default function TaskDetailPage() {
  const params = useParams();
  const taskId = String(params?.id ?? "");
  const [task, setTask] = useState<Task | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [state, setState] = useState<"loading" | "waiting" | "ok" | "missing" | "offline">("loading");

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout>;
    const startedAt = Date.now();
    const load = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/tasks/${taskId}`);
        if (res.status === 404) {
          if (stop) return;
          // A task opened straight after funding can be a few blocks ahead of the indexer: keep checking for 2 minutes.
          if (Date.now() - startedAt < 120_000) {
            setState("waiting");
            timer = setTimeout(load, 3000);
          } else {
            setState("missing");
          }
          return;
        }
        const data: Task = await res.json();
        if (stop) return;
        setTask(data);
        setState("ok");
        const settled = ["Released", "Refunded", "Expired"].includes(data.status);
        if (!settled) timer = setTimeout(load, 3000); // keep polling until the task settles
      } catch {
        if (stop) return;
        setState((s) => (s === "ok" ? s : "offline"));
        timer = setTimeout(load, 5000); // try again when the API is back
      }
    };
    load();
    return () => {
      stop = true;
      clearTimeout(timer);
    };
  }, [taskId]);

  useEffect(() => {
    if (!task?.result_uri) return;
    fetch(task.result_uri)
      .then((r) => (r.ok ? r.json() : null))
      .then((r) => r && setReport(r))
      .catch(() => {});
  }, [task?.result_uri]);

  if (state !== "ok" || !task) {
    return (
      <div className="py-24 text-center">
        <div className="display text-4xl font-bold">
          {state === "loading"
            ? "Loading task…"
            : state === "waiting"
              ? `Waiting for task #${taskId}…`
              : state === "missing" ? `Task #${taskId} not found.` : "Can't reach the Vouch API."}
        </div>
        <p className="mt-4 text-[var(--ink-2)]">
          {state === "waiting"
            ? "It was just funded on Avalanche. This page loads it automatically in a few seconds."
            : state === "missing"
            ? "No task with this number exists yet. Check the number, or open it from the agent's page."
            : state === "offline"
              ? "The page will work again once the API is back."
              : ""}
        </p>
        <Link href="/" className="btn btn-ink mt-8">
          Back home
        </Link>
      </div>
    );
  }

  const ev = (name: string) => task.events.find((e) => e.event_name === name);
  const funded = ev("TaskFunded");
  const submitted = ev("WorkSubmitted");
  const settled = ev("Settled");
  const expired = ev("Expired");
  const verdict = task.verdict;
  const passed = settled?.payload?.passed === true || task.status === "Released";
  const score = verdict?.final ?? (settled?.payload?.score !== undefined ? Number(settled.payload.score) : null);

  const steps = [
    { label: "Funded", detail: `${usdc(task.amount)} locked by ${short(task.client)}`, e: funded },
    { label: "Work submitted", detail: `${agentName(task.agent_id)} submitted its report`, e: submitted },
    {
      label: "Validated",
      detail: score !== null ? `Validator ${short(task.validator)} scored it ${score}/100${verdict?.capped ? " (capped)" : ""}` : "Waiting for the validator",
      e: verdict ? { tx_hash: "", block_number: "", event_name: "", payload: {} } : undefined,
    },
    {
      label: expired ? "Expired" : passed ? "Paid" : "Refunded",
      detail: settled
        ? passed
          ? `${usdc(task.amount)} released to the agent`
          : `${usdc(task.amount)} refunded to the client`
        : expired
          ? `${usdc(task.amount)} refunded after the deadline`
          : "Waiting for settlement",
      e: settled ?? expired,
    },
  ];

  // The first unfinished step is the one being worked on (none once the task is settled or expired).
  const finished = Boolean(settled || expired);
  const activeStep = finished ? -1 : steps.findIndex((st) => !st.e);

  const receipt: ReceiptData = {
    taskId: Number(task.task_id),
    agentName: agentName(task.agent_id),
    fundedAmount: usdc(task.amount),
    fundingTx: funded?.tx_hash ?? "",
    submissionURI: "token-report.v1",
    submissionTx: submitted?.tx_hash ?? "",
    validatedScore: score ?? 0,
    validationTx: "",
    settleStatus: passed ? "passed" : "failed",
    settleAmount: usdc(task.amount),
    settleTx: (settled ?? expired)?.tx_hash ?? "",
    blockNumber: Number((settled ?? submitted ?? funded)?.block_number ?? 0),
  };

  return (
    <div>
      <Link href="/agents" className="mono inline-flex items-center gap-2 text-sm text-[var(--ink-2)] hover:text-[var(--ink)]">
        <ArrowLeft className="h-4 w-4" /> All agents
      </Link>

      <Reveal>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <h1 className="display text-6xl font-extrabold tracking-[-0.045em] md:text-7xl">Task #{task.task_id}</h1>
          <span className={`mono rounded-full px-4 py-1.5 text-sm font-medium ${STATUS_STYLE[task.status] ?? "bg-[var(--ground)]"}`}>
            {task.status}
          </span>
        </div>
        <p className="mt-4 max-w-2xl text-lg text-[var(--ink-2)]">
          {agentName(task.agent_id)} · {usdc(task.amount)} · pass mark {task.pass_score}/100 · every step below is a transaction on
          Avalanche Fuji.
        </p>
      </Reveal>

      <div className="mt-12 grid items-start gap-8 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          {/* Timeline */}
          <Reveal>
            <div className="rounded-[28px] border border-[var(--rule)] bg-white p-8">
              <div className="eyebrow text-[var(--ink-2)]">Lifecycle</div>
              <ol className="mt-8">
                {steps.map((s, i) => {
                  const done = Boolean(s.e);
                  const active = i === activeStep;
                  return (
                    <li key={s.label} className="relative flex gap-5 pb-9 last:pb-0">
                      {i < steps.length - 1 && (
                        <span className={`absolute left-[15px] top-9 h-[calc(100%-28px)] w-0.5 ${done ? "bg-[var(--ink)]" : "bg-[var(--rule)]"}`} />
                      )}
                      <span
                        className={`relative grid h-8 w-8 shrink-0 place-items-center rounded-full ${
                          done
                            ? i === 3 && !passed
                              ? "bg-[var(--brand)] text-white"
                              : "bg-[var(--ink)] text-white"
                            : active
                              ? "bg-[var(--brand)] text-white"
                              : "border-2 border-[var(--rule)] text-[var(--ink-2)]"
                        }`}
                      >
                        {active && <span className="absolute inset-0 animate-ping rounded-full bg-[var(--brand)] opacity-30" aria-hidden="true" />}
                        {done ? (
                          i === 3 && !passed ? <XIcon className="h-4 w-4" /> : <Check className="h-4 w-4" />
                        ) : active ? (
                          <Loader2 className="relative h-4 w-4 animate-spin" />
                        ) : (
                          <Clock className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <span className={`display text-xl font-bold ${!done && !active ? "text-[var(--ink-2)]" : ""}`}>{s.label}</span>
                          {s.e?.block_number && <span className="mono text-xs text-[var(--ink-2)]">block {Number(s.e.block_number).toLocaleString("en-US")}</span>}
                        </div>
                        {active ? (
                          <WorkingLine messages={WORKING[i](agentName(task.agent_id))} />
                        ) : (
                          <div className="mt-1 text-[var(--ink-2)]">{done ? s.detail : "Up next"}</div>
                        )}
                        {s.e?.tx_hash && (
                          <a
                            href={`${TX}${s.e.tx_hash}`}
                            target="_blank"
                            rel="noreferrer"
                            className="mono mt-2 inline-flex items-center gap-1.5 text-sm text-[var(--seal)] hover:underline"
                          >
                            {short(s.e.tx_hash)} <ArrowUpRight className="h-3.5 w-3.5" />
                          </a>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          </Reveal>

          {/* Fact check */}
          <Reveal>
            <div className="overflow-hidden rounded-[28px] border border-[var(--rule)] bg-white">
              <div className="flex flex-wrap items-end justify-between gap-3 p-8 pb-6">
                <div>
                  <div className="eyebrow text-[var(--ink-2)]">Fact check</div>
                  <h2 className="display mt-3 text-3xl font-bold">What the validator re-read on-chain</h2>
                </div>
                {verdict && (
                  <div className="text-right">
                    <div className={`display text-5xl font-extrabold ${verdict.final >= task.pass_score ? "" : "text-[var(--seal)]"}`}>
                      {verdict.final}
                      <span className="text-2xl text-[var(--ink-2)]">/100</span>
                    </div>
                    <div className="mono text-xs text-[var(--ink-2)]">
                      facts {verdict.factsScore}/60 · report {verdict.rubricScore}/40
                    </div>
                  </div>
                )}
              </div>
              {verdict ? (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[560px] text-left text-sm">
                    <thead>
                      <tr className="mono border-y border-[var(--rule)] text-xs uppercase tracking-[0.12em] text-[var(--ink-2)]">
                        <th className="px-8 py-3 font-medium">Fact</th>
                        <th className="px-4 py-3 font-medium">On-chain</th>
                        <th className="px-4 py-3 font-medium">Agent reported</th>
                        <th className="px-8 py-3 text-right font-medium">Result</th>
                      </tr>
                    </thead>
                    <tbody>
                      {verdict.factsChecked.map((f) => (
                        <tr key={f.field} className={`border-b border-[var(--rule)] last:border-b-0 ${f.ok ? "" : "bg-[#fff3f3]"}`}>
                          <td className="mono px-8 py-4">{f.field}</td>
                          <td className="mono break-all px-4 py-4">{fmt(f.expected)}</td>
                          <td className={`mono break-all px-4 py-4 ${f.ok ? "" : "font-semibold text-[var(--seal)]"}`}>{fmt(f.got)}</td>
                          <td className="px-8 py-4 text-right">
                            <span className={`inline-flex items-center gap-1.5 font-medium ${f.ok ? "text-[var(--pass)]" : "text-[var(--seal)]"}`}>
                              {f.ok ? <Check className="h-4 w-4" /> : <XIcon className="h-4 w-4" />}
                              {f.ok ? "Match" : "Wrong"}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {verdict.rubricReasons?.length > 0 && (
                    <div className="border-t border-[var(--rule)] px-8 py-5 text-sm text-[var(--ink-2)]">
                      {verdict.rubricReasons.join(" · ")}
                    </div>
                  )}
                </div>
              ) : (
                <div className="border-t border-[var(--rule)] px-8 py-6 text-[var(--ink-2)]">The validator hasn&apos;t scored this task yet.</div>
              )}
            </div>
          </Reveal>

          {/* Agent report */}
          {report?.analysis && (
            <Reveal>
              <div className="rounded-[28px] border border-[var(--rule)] bg-white p-8">
                <div className="eyebrow text-[var(--ink-2)]">The agent&apos;s report</div>
                <p className="mt-5 text-lg">{report.analysis.summary}</p>
                <ul className="mt-6 space-y-3">
                  {report.analysis.risks.map((r, i) => (
                    <li key={i} className="flex gap-3">
                      <span
                        className={`mono h-fit shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium uppercase ${
                          r.level === "high" ? "bg-[#ffe4e4] text-[var(--seal)]" : r.level === "medium" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {r.level}
                      </span>
                      <span className="text-[var(--ink-2)]">{r.note}</span>
                    </li>
                  ))}
                </ul>
                {task.result_uri && (
                  <a href={task.result_uri} target="_blank" rel="noreferrer" className="mono mt-6 inline-flex items-center gap-1.5 text-sm text-[var(--ink-2)] hover:text-[var(--ink)]">
                    Raw report JSON <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </Reveal>
          )}
        </div>

        <div className="lg:sticky lg:top-28 lg:col-span-5">
          <Reveal>
            <LiveReceipt data={receipt} />
            <div className="mono mt-6 space-y-1.5 text-center text-xs text-[var(--ink-2)]">
              <div>
                Client{" "}
                <a className="underline" href={`${ADDR}${task.client}`} target="_blank" rel="noreferrer">
                  {short(task.client)}
                </a>{" "}
                · Validator{" "}
                <a className="underline" href={`${ADDR}${task.validator}`} target="_blank" rel="noreferrer">
                  {short(task.validator)}
                </a>
              </div>
            </div>
          </Reveal>
        </div>
      </div>
    </div>
  );
}
