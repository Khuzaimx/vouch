"use client";

import { useEffect, useMemo, useState } from "react";
import { DEFAULT_FUJI_DEPLOYMENT as D } from "shared";
import { API_BASE_URL } from "@/config/api";

export type ApiAgent = { agent_id: string; slug: string; name: string; wallet: string; verified_score: number; raw_feedback_count: number };
export type ApiTask = { task_id: string; agent_id: string; amount: string; status: string; pass_score: number; client: string };

export type BoardRow = {
  id: string;
  slug: "honest" | "sloppy";
  name: string;
  blurb: string;
  wallet: string;
  score: number;
  reviews: number;
  passed: number;
  failed: number;
  earned: number;
  tasks: ApiTask[];
};

// Real seeded Fuji results, used until the API answers.
const BASE: BoardRow[] = [
  {
    id: String(D.agents.honest.agentId),
    slug: "honest",
    name: "Honest Analyst",
    blurb: "Reads token facts from the chain and writes an accurate risk report.",
    wallet: D.agents.honest.wallet,
    score: 100,
    reviews: 1,
    passed: 1,
    failed: 0,
    earned: 1,
    tasks: [],
  },
  {
    id: String(D.agents.sloppy.agentId),
    slug: "sloppy",
    name: "Sloppy Analyst (Demo)",
    blurb: "Test agent that deliberately reports supply ×10 and hides the owner, to show the validator catching it.",
    wallet: D.agents.sloppy.wallet,
    score: 40,
    reviews: 1,
    passed: 0,
    failed: 1,
    earned: 0,
    tasks: [],
  },
];

/** Agents and tasks from the Vouch API, merged into leaderboard rows. */
export function useVouchBoard() {
  const [agents, setAgents] = useState<ApiAgent[] | null>(null);
  const [tasks, setTasks] = useState<ApiTask[] | null>(null);

  useEffect(() => {
    const get = (path: string) => fetch(`${API_BASE_URL}${path}`).then((r) => (r.ok ? r.json() : Promise.reject()));
    get("/agents").then((a) => Array.isArray(a) && a.length && setAgents(a)).catch(() => {});
    get("/tasks?limit=200").then((t) => Array.isArray(t) && setTasks(t)).catch(() => {});
  }, []);

  const rows = useMemo(
    () =>
      BASE.map((row) => {
        const a = agents?.find((x) => String(x.agent_id) === row.id);
        const mine = (tasks ?? []).filter((t) => String(t.agent_id) === row.id).sort((x, y) => Number(y.task_id) - Number(x.task_id));
        if (!a || !tasks) return { ...row, tasks: mine };
        const released = mine.filter((t) => t.status === "Released");
        return {
          ...row,
          score: a.verified_score,
          reviews: a.raw_feedback_count,
          passed: released.length,
          failed: mine.filter((t) => t.status === "Refunded").length,
          earned: released.reduce((s, t) => s + Number(t.amount) / 1e6, 0),
          tasks: mine,
        };
      }),
    [agents, tasks]
  );

  return { rows, live: Boolean(agents && tasks) };
}
