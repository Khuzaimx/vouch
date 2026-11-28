import pg from "pg";

// Event args from viem contain bigints, which JSON.stringify cannot serialize.
const toJson = (value: unknown) =>
  JSON.stringify(value, (_key, v) => (typeof v === "bigint" ? v.toString() : v));

export interface TaskRecord {
  task_id: number;
  client: string;
  validator: string;
  agent_id: number;
  amount: string;
  deadline: number;
  pass_score: number;
  status: string;
  spec_uri: string;
  spec_hash: string;
  result_uri?: string | null;
  request_hash?: string | null;
  via_x402: boolean;
  created_at?: Date;
  updated_at?: Date;
}

export interface TaskEventRecord {
  id?: number;
  task_id: number;
  event_name: string;
  block_number: number;
  tx_hash: string;
  payload: any;
  created_at?: Date;
}

export interface AgentRecord {
  agent_id: number;
  slug: string;
  name: string;
  wallet: string;
  verified_score: number;
  raw_feedback_count: number;
  tasks_passed: number;
  tasks_failed: number;
  updated_at?: Date;
}

class Database {
  private pool: pg.Pool | null = null;
  private isConnected = false;

  // In-memory fallback
  private memArtifacts = new Map<string, any>();
  private memTasks = new Map<number, TaskRecord>();
  private memEvents: TaskEventRecord[] = [];
  private memAgents = new Map<number, AgentRecord>();
  private memLastBlock: bigint = 0n;

  constructor() {
    const dbUrl = process.env.DATABASE_URL;
    if (dbUrl && !dbUrl.includes("USER:PASSWORD@HOST/DB")) {
      try {
        this.pool = new pg.Pool({
          connectionString: dbUrl,
          // Local and in-network Postgres (sslmode=disable) has no TLS; hosted Postgres needs it.
          ssl: dbUrl.includes("localhost") || dbUrl.includes("sslmode=disable") ? false : { rejectUnauthorized: false }
        });
      } catch (err) {
        console.warn("[DB] Pool creation failed, using in-memory store:", err);
      }
    }
  }

  async init(): Promise<void> {
    if (!this.pool) {
      console.log("[DB] Using in-memory fallback store");
      return;
    }
    try {
      const client = await this.pool.connect();
      try {
        await client.query(`
          CREATE TABLE IF NOT EXISTS artifacts (
            hash VARCHAR(66) PRIMARY KEY,
            json JSONB NOT NULL,
            created_at TIMESTAMPTZ DEFAULT NOW()
          );
          CREATE TABLE IF NOT EXISTS tasks (
            task_id BIGINT PRIMARY KEY,
            client VARCHAR(42) NOT NULL,
            validator VARCHAR(42) NOT NULL,
            agent_id BIGINT NOT NULL,
            amount NUMERIC NOT NULL,
            deadline BIGINT NOT NULL,
            pass_score INT NOT NULL,
            status VARCHAR(20) NOT NULL,
            spec_uri TEXT NOT NULL,
            spec_hash VARCHAR(66) NOT NULL,
            result_uri TEXT,
            request_hash VARCHAR(66),
            via_x402 BOOLEAN DEFAULT FALSE,
            created_at TIMESTAMPTZ DEFAULT NOW(),
            updated_at TIMESTAMPTZ DEFAULT NOW()
          );
          CREATE TABLE IF NOT EXISTS task_events (
            id SERIAL PRIMARY KEY,
            task_id BIGINT NOT NULL,
            event_name VARCHAR(50) NOT NULL,
            block_number BIGINT NOT NULL,
            tx_hash VARCHAR(66) NOT NULL,
            payload JSONB NOT NULL,
            created_at TIMESTAMPTZ DEFAULT NOW()
          );
          CREATE TABLE IF NOT EXISTS agents (
            agent_id BIGINT PRIMARY KEY,
            slug VARCHAR(50) NOT NULL,
            name TEXT NOT NULL,
            wallet VARCHAR(42) NOT NULL,
            verified_score INT DEFAULT 0,
            raw_feedback_count INT DEFAULT 0,
            tasks_passed INT DEFAULT 0,
            tasks_failed INT DEFAULT 0,
            updated_at TIMESTAMPTZ DEFAULT NOW()
          );
          CREATE TABLE IF NOT EXISTS indexer_state (
            key VARCHAR(50) PRIMARY KEY,
            last_block BIGINT NOT NULL
          );
        `);
        this.isConnected = true;
        console.log("[DB] Postgres tables initialized successfully");
      } finally {
        client.release();
      }
    } catch (err) {
      console.warn("[DB] Postgres connection failed, using in-memory store:", err);
      this.isConnected = false;
    }
  }

  async saveArtifact(hash: string, json: any): Promise<void> {
    if (this.isConnected && this.pool) {
      await this.pool.query(
        "INSERT INTO artifacts (hash, json) VALUES ($1, $2) ON CONFLICT (hash) DO NOTHING",
        [hash, toJson(json)]
      );
    } else {
      this.memArtifacts.set(hash, json);
    }
  }

  async getArtifact(hash: string): Promise<any | null> {
    if (this.isConnected && this.pool) {
      const res = await this.pool.query("SELECT json FROM artifacts WHERE hash = $1", [hash]);
      return res.rows[0]?.json || null;
    }
    return this.memArtifacts.get(hash) || null;
  }

  /** The validator's verdict document for a validation request, if it has been stored. */
  async getVerdictByRequestHash(requestHash: string): Promise<any | null> {
    const wanted = requestHash.toLowerCase();
    if (this.isConnected && this.pool) {
      const res = await this.pool.query(
        "SELECT json FROM artifacts WHERE json->>'type' = 'vouch.verdict.v1' AND lower(json->>'requestHash') = $1 ORDER BY created_at DESC LIMIT 1",
        [wanted]
      );
      return res.rows[0]?.json || null;
    }
    for (const doc of this.memArtifacts.values()) {
      if (doc?.type === "vouch.verdict.v1" && String(doc.requestHash).toLowerCase() === wanted) return doc;
    }
    return null;
  }

  async upsertTask(task: TaskRecord): Promise<void> {
    if (this.isConnected && this.pool) {
      await this.pool.query(
        `INSERT INTO tasks (
          task_id, client, validator, agent_id, amount, deadline, pass_score,
          status, spec_uri, spec_hash, result_uri, request_hash, via_x402, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW())
        ON CONFLICT (task_id) DO UPDATE SET
          status = EXCLUDED.status,
          result_uri = COALESCE(EXCLUDED.result_uri, tasks.result_uri),
          request_hash = COALESCE(EXCLUDED.request_hash, tasks.request_hash),
          updated_at = NOW()`,
        [
          task.task_id,
          task.client,
          task.validator,
          task.agent_id,
          task.amount,
          task.deadline,
          task.pass_score,
          task.status,
          task.spec_uri,
          task.spec_hash,
          task.result_uri || null,
          task.request_hash || null,
          task.via_x402
        ]
      );
    } else {
      const existing = this.memTasks.get(task.task_id);
      this.memTasks.set(task.task_id, {
        ...existing,
        ...task,
        result_uri: task.result_uri || existing?.result_uri || null,
        request_hash: task.request_hash || existing?.request_hash || null,
        updated_at: new Date()
      });
    }
  }

  async getTasks(status?: string, limit = 50): Promise<TaskRecord[]> {
    if (this.isConnected && this.pool) {
      let query = "SELECT * FROM tasks";
      const params: any[] = [];
      if (status) {
        query += " WHERE LOWER(status) = LOWER($1)";
        params.push(status);
      }
      query += ` ORDER BY task_id DESC LIMIT $${params.length + 1}`;
      params.push(limit);
      const res = await this.pool.query(query, params);
      return res.rows;
    }
    let list = Array.from(this.memTasks.values());
    if (status) {
      list = list.filter((t) => t.status.toLowerCase() === status.toLowerCase());
    }
    return list.sort((a, b) => b.task_id - a.task_id).slice(0, limit);
  }

  async getTaskById(taskId: number): Promise<TaskRecord | null> {
    if (this.isConnected && this.pool) {
      const res = await this.pool.query("SELECT * FROM tasks WHERE task_id = $1", [taskId]);
      return res.rows[0] || null;
    }
    return this.memTasks.get(taskId) || null;
  }

  async addTaskEvent(event: TaskEventRecord): Promise<void> {
    if (this.isConnected && this.pool) {
      await this.pool.query(
        `INSERT INTO task_events (task_id, event_name, block_number, tx_hash, payload)
         VALUES ($1, $2, $3, $4, $5)`,
        [event.task_id, event.event_name, event.block_number, event.tx_hash, toJson(event.payload)]
      );
    } else {
      this.memEvents.push({ ...event, created_at: new Date() });
    }
  }

  async getTaskEvents(taskId: number): Promise<TaskEventRecord[]> {
    if (this.isConnected && this.pool) {
      const res = await this.pool.query(
        "SELECT * FROM task_events WHERE task_id = $1 ORDER BY block_number ASC, id ASC",
        [taskId]
      );
      return res.rows;
    }
    return this.memEvents.filter((e) => e.task_id === taskId);
  }

  async upsertAgent(agent: AgentRecord): Promise<void> {
    if (this.isConnected && this.pool) {
      await this.pool.query(
        `INSERT INTO agents (agent_id, slug, name, wallet, verified_score, raw_feedback_count, tasks_passed, tasks_failed, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, NOW())
         ON CONFLICT (agent_id) DO UPDATE SET
           verified_score = EXCLUDED.verified_score,
           raw_feedback_count = EXCLUDED.raw_feedback_count,
           tasks_passed = EXCLUDED.tasks_passed,
           tasks_failed = EXCLUDED.tasks_failed,
           updated_at = NOW()`,
        [
          agent.agent_id,
          agent.slug,
          agent.name,
          agent.wallet,
          agent.verified_score,
          agent.raw_feedback_count,
          agent.tasks_passed,
          agent.tasks_failed
        ]
      );
    } else {
      this.memAgents.set(agent.agent_id, { ...agent, updated_at: new Date() });
    }
  }

  async getAgents(): Promise<AgentRecord[]> {
    if (this.isConnected && this.pool) {
      const res = await this.pool.query("SELECT * FROM agents ORDER BY agent_id ASC");
      return res.rows;
    }
    return Array.from(this.memAgents.values()).sort((a, b) => a.agent_id - b.agent_id);
  }

  async getStats(): Promise<{
    tasksSettled: number;
    usdcPaidOut: string;
    usdcRefunded: string;
    averageVerifiedScore: number;
    lastIndexedBlock: number;
  }> {
    const tasks = await this.getTasks(undefined, 1000);
    const settled = tasks.filter((t) => t.status === "Released" || t.status === "Refunded");
    const released = tasks.filter((t) => t.status === "Released");
    const refunded = tasks.filter((t) => t.status === "Refunded");

    const paidOut = released.reduce((acc, t) => acc + BigInt(t.amount || "0"), 0n);
    const refAmount = refunded.reduce((acc, t) => acc + BigInt(t.amount || "0"), 0n);

    const agents = await this.getAgents();
    const scores = agents.map((a) => a.verified_score).filter((s) => s > 0);
    const avgScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

    return {
      tasksSettled: settled.length,
      usdcPaidOut: (Number(paidOut) / 1e6).toFixed(2),
      usdcRefunded: (Number(refAmount) / 1e6).toFixed(2),
      averageVerifiedScore: avgScore,
      lastIndexedBlock: Number(this.memLastBlock)
    };
  }

  async getIndexerLastBlock(defaultBlock: bigint): Promise<bigint> {
    if (this.isConnected && this.pool) {
      const res = await this.pool.query("SELECT last_block FROM indexer_state WHERE key = 'fuji'");
      if (res.rows[0]) {
        return BigInt(res.rows[0].last_block);
      }
    }
    return this.memLastBlock || defaultBlock;
  }

  async setIndexerLastBlock(block: bigint): Promise<void> {
    this.memLastBlock = block;
    if (this.isConnected && this.pool) {
      await this.pool.query(
        "INSERT INTO indexer_state (key, last_block) VALUES ('fuji', $1) ON CONFLICT (key) DO UPDATE SET last_block = EXCLUDED.last_block",
        [block.toString()]
      );
    }
  }
}

export const db = new Database();

