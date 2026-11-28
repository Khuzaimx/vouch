import dotenv from "dotenv";
dotenv.config();

import {
  loadDeploymentAddresses,
  getFujiPublicClient,
  getChunkedLogs,
  hashCanonicalJson,
  TaskEscrowAbi,
  VouchValidationRegistryAbi,
  IERC20Abi,
  type TaskResult,
  type ValidationRequestDoc,
  type TaskSpec
} from "shared";
import {
  createWalletClient,
  http,
  decodeEventLog,
  getContract,
  type Hex,
  type Address
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { avalancheFuji } from "viem/chains";
import Anthropic from "@anthropic-ai/sdk";
import { compatChatJson, compatLlm } from "shared";

const API_BASE = process.env.PUBLIC_API_BASE_URL || "http://localhost:3001";
const EIP1967_IMPLEMENTATION_SLOT =
  "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc" as Hex;

class WorkerAgent {
  private mode: "honest" | "sloppy";
  private privateKey: Hex;
  private account: any;
  private publicClient: any;
  private walletClient: any;
  private agentId: number = 0;
  private processedTasks = new Set<number>();
  private lastCheckedBlock: bigint = 0n;
  private anthropic: Anthropic | null = null;

  constructor(mode: "honest" | "sloppy", privateKey: Hex) {
    this.mode = mode;
    this.privateKey = privateKey;
    this.account = privateKeyToAccount(privateKey);
    const rpc = process.env.FUJI_RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc";
    this.publicClient = getFujiPublicClient(rpc);
    this.walletClient = createWalletClient({
      account: this.account,
      chain: avalancheFuji,
      transport: http(rpc)
    });

    if (process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY.startsWith("sk-")) {
      this.anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    }
  }

  async start(): Promise<void> {
    const deployment = loadDeploymentAddresses();
    this.agentId = this.mode === "honest" ? deployment.agents.honest.agentId : deployment.agents.sloppy.agentId;
    this.lastCheckedBlock = BigInt(deployment.deployBlock || 0);

    console.log(`[Worker:${this.mode}] Started for agentId: ${this.agentId}, wallet: ${this.account.address}`);

    const runLoop = async () => {
      try {
        await this.pollTasks();
      } catch (err) {
        console.warn(`[Worker:${this.mode}] Loop error:`, err);
      }
      setTimeout(runLoop, 4000);
    };
    runLoop();
  }

  private async pollTasks(): Promise<void> {
    const deployment = loadDeploymentAddresses();
    if (!deployment.taskEscrow) return;

    const latestBlock = await this.publicClient.getBlockNumber();
    if (this.lastCheckedBlock > latestBlock) return;

    const logs = await getChunkedLogs({
      client: this.publicClient,
      address: deployment.taskEscrow as Address,
      fromBlock: this.lastCheckedBlock,
      toBlock: latestBlock,
      chunkSize: 100n
    });

    for (const log of logs) {
      try {
        const decoded: any = decodeEventLog({
          abi: TaskEscrowAbi,
          data: log.data,
          topics: log.topics
        });

        if (decoded.eventName === "TaskFunded") {
          const taskId = Number(decoded.args.taskId);
          const taskAgentId = Number(decoded.args.agentId);

          if (taskAgentId === this.agentId && !this.processedTasks.has(taskId)) {
            this.processedTasks.add(taskId);
            await this.handleTask(taskId, decoded.args, deployment);
          }
        }
      } catch {}
    }

    this.lastCheckedBlock = latestBlock + 1n;
  }

  private async handleTask(taskId: number, args: any, deployment: any): Promise<void> {
    // On restart the worker replays old TaskFunded events; only Funded tasks still need work.
    try {
      const task: any = await this.publicClient.readContract({
        address: deployment.taskEscrow as Address,
        abi: TaskEscrowAbi,
        functionName: "getTask",
        args: [BigInt(taskId)]
      });
      if (Number(task.status) !== 1) return;
    } catch (err: any) {
      console.warn(`[Worker:${this.mode}] Could not read task ${taskId} status, skipping:`, err?.message ?? err);
      return;
    }
    console.log(`[Worker:${this.mode}] Handling task ${taskId}...`);
    const { specURI, specHash, validator } = args;

    // 1. Fetch spec and verify hash
    let spec: TaskSpec;
    try {
      const res = await fetch(specURI);
      spec = (await res.json()) as TaskSpec;
    } catch (e: any) {
      console.error(`[Worker:${this.mode}] Failed to fetch spec: ${specURI}`, e.message);
      return;
    }

    const computedHash = hashCanonicalJson(spec);
    if (computedHash.toLowerCase() !== specHash.toLowerCase()) {
      console.error(`[Worker:${this.mode}] Spec hash mismatch! Expected: ${specHash}, got: ${computedHash}`);
      return;
    }

    // 2. Read facts from Fuji at pinned block
    const pinnedBlock = await this.publicClient.getBlockNumber();
    const tokenAddr = spec.token as Address;

    let name = "Unknown";
    let symbol = "UNK";
    let decimals = 18;
    let totalSupply = "0";
    let owner: Address | null = null;
    let bytecodeSize = 0;
    let implementation: Address | null = null;

    try {
      const code = await this.publicClient.getBytecode({ address: tokenAddr, blockNumber: pinnedBlock });
      bytecodeSize = code ? (code.length - 2) / 2 : 0;

      try {
        name = (await this.publicClient.readContract({
          address: tokenAddr,
          abi: IERC20Abi,
          functionName: "name"
        })) as string;
      } catch {}

      try {
        symbol = (await this.publicClient.readContract({
          address: tokenAddr,
          abi: IERC20Abi,
          functionName: "symbol"
        })) as string;
      } catch {}

      try {
        decimals = Number(
          await this.publicClient.readContract({
            address: tokenAddr,
            abi: IERC20Abi,
            functionName: "decimals"
          })
        );
      } catch {}

      try {
        totalSupply = (
          await this.publicClient.readContract({
            address: tokenAddr,
            abi: IERC20Abi,
            functionName: "totalSupply"
          })
        ).toString();
      } catch {}

      // Try reading owner
      try {
        const ownerVal = await this.publicClient.readContract({
          address: tokenAddr,
          abi: [{ name: "owner", type: "function", inputs: [], outputs: [{ type: "address" }] }],
          functionName: "owner"
        });
        owner = ownerVal as Address;
      } catch {}

      // Check EIP-1967 implementation slot
      try {
        const slotVal = await this.publicClient.getStorageAt({
          address: tokenAddr,
          slot: EIP1967_IMPLEMENTATION_SLOT
        });
        if (slotVal && slotVal !== "0x0000000000000000000000000000000000000000000000000000000000000000") {
          implementation = ("0x" + slotVal.slice(26)) as Address;
        }
      } catch {}
    } catch (readErr: any) {
      console.warn(`[Worker:${this.mode}] Token read warnings:`, readErr.message);
    }

    // 3. Sloppy mode adjustments (deliberate demo flaw)
    if (this.mode === "sloppy") {
      try {
        const bigSupply = BigInt(totalSupply) * 10n;
        totalSupply = bigSupply.toString();
      } catch {
        totalSupply = "10000000000000000000";
      }
      owner = null; // Deliberately dropped
      console.log(`[Worker:sloppy] Applied deliberate flaw: totalSupply multiplied by 10 and owner dropped.`);
    }

    // 4. Generate Analysis via LLM or deterministic analysis
    const facts = {
      name,
      symbol,
      decimals,
      totalSupply,
      owner,
      bytecodeSize,
      eip1967Implementation: implementation
    };

    const analysis = await this.generateAnalysis(facts);

    const taskResult: TaskResult = {
      type: "vouch.result.token-report.v1",
      taskId,
      agentId: this.agentId,
      readAtBlock: Number(pinnedBlock),
      facts,
      analysis
    };

    // 5. POST TaskResult to /artifacts
    const resultHash = hashCanonicalJson(taskResult);
    const postRes1 = await fetch(`${API_BASE}/artifacts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(taskResult)
    });
    const { uri: resultURI } = (await postRes1.json()) as any;

    // 6. Build ValidationRequestDoc and POST to /artifacts
    const validationDoc: ValidationRequestDoc = {
      type: "vouch.validation-request.v1",
      taskId,
      agentId: this.agentId,
      escrow: deployment.taskEscrow as Address,
      specURI,
      specHash,
      resultURI,
      resultHash
    };
    const requestHash = hashCanonicalJson(validationDoc);
    const postRes2 = await fetch(`${API_BASE}/artifacts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(validationDoc)
    });
    const { uri: requestURI } = (await postRes2.json()) as any;

    // 7. Call validationRequest on VouchValidationRegistry, then submitWork on TaskEscrow
    console.log(`[Worker:${this.mode}] Calling validationRequest for task ${taskId}...`);
    const valTx = await this.walletClient.writeContract({
      address: deployment.validationRegistry as Address,
      abi: VouchValidationRegistryAbi,
      functionName: "validationRequest",
      args: [validator as Address, BigInt(this.agentId), requestURI, requestHash]
    });
    await this.publicClient.waitForTransactionReceipt({ hash: valTx });

    console.log(`[Worker:${this.mode}] Calling submitWork on TaskEscrow for task ${taskId}...`);
    const submitTx = await this.walletClient.writeContract({
      address: deployment.taskEscrow as Address,
      abi: TaskEscrowAbi,
      functionName: "submitWork",
      args: [BigInt(taskId), resultURI, requestHash]
    });
    await this.publicClient.waitForTransactionReceipt({ hash: submitTx });

    console.log(`[Worker:${this.mode}] Task ${taskId} successfully submitted!`);
  }

  private async generateAnalysis(facts: any): Promise<{ summary: string; risks: { level: "low" | "medium" | "high"; note: string }[] }> {
    if (this.anthropic) {
      try {
        const prompt = `Act as an expert token risk analyst. Review these on-chain facts and output strict JSON with fields:
summary: string,
risks: array of { level: "low" | "medium" | "high", note: string }.
No prose outside JSON.
Facts: ${JSON.stringify(facts)}`;

        const resp = await this.anthropic.messages.create({
          model: process.env.LLM_MODEL || "claude-sonnet-5-5",
          max_tokens: 4000,
          output_config: { effort: "low" },
          messages: [{ role: "user", content: prompt }]
        });

        // Current models can return a thinking block first, so collect every text block.
        const text = resp.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          const parsed = JSON.parse(jsonMatch[0]);
          if (parsed.summary && Array.isArray(parsed.risks)) {
            return parsed;
          }
        }
      } catch (err) {
        console.warn(`[Worker:${this.mode}] LLM call error, using deterministic risk engine:`, err);
      }
    }

    // Gemini or Groq via LLM_API_KEY (see shared/llm.ts).
    if (!this.anthropic && compatLlm()) {
      const parsed = await compatChatJson(
        "You are an expert token risk analyst. Reply with only a JSON object: " +
          '{"summary": string, "risks": [{"level": "low"|"medium"|"high", "note": string}]}. ' +
          "Base every claim on the facts given. Call out owner mint or pause powers and proxy upgradeability when present. " +
          "Keep the summary under 60 words and give 2 to 4 risks.",
        `On-chain facts for the token: ${JSON.stringify(facts)}`
      );
      const risks = Array.isArray(parsed?.risks)
        ? (parsed!.risks as any[])
            .filter((r) => r && typeof r.note === "string")
            .map((r) => ({ level: (["low", "medium", "high"].includes(r.level) ? r.level : "medium") as "low" | "medium" | "high", note: String(r.note) }))
        : [];
      if (parsed && typeof parsed.summary === "string" && risks.length) {
        return { summary: parsed.summary, risks };
      }
      console.warn(`[Worker:${this.mode}] LLM analysis unusable, using deterministic risk engine.`);
    }

    // Deterministic rule-based risk evaluation
    const risks: { level: "low" | "medium" | "high"; note: string }[] = [];
    if (facts.eip1967Implementation) {
      risks.push({ level: "medium", note: "Token is behind an EIP-1967 upgradeable proxy; logic may change without notice." });
    }
    if (facts.owner) {
      risks.push({ level: "high", note: `Privileged owner detected at ${facts.owner} with potential mint/pause authority.` });
    } else {
      risks.push({ level: "low", note: "No explicit owner found or ownership renounced." });
    }
    if (facts.bytecodeSize < 1000) {
      risks.push({ level: "medium", note: "Extremely compact bytecode size; verify standard ERC-20 compliance." });
    }

    const summary = `Automated technical audit for ${facts.name} (${facts.symbol}). Decimals: ${facts.decimals}, Total Supply: ${facts.totalSupply}. Bytecode size: ${facts.bytecodeSize} bytes.`;
    return { summary, risks };
  }
}

async function main() {
  const honestKey = process.env.WORKER_HONEST_PRIVATE_KEY as Hex;
  const sloppyKey = process.env.WORKER_SLOPPY_PRIVATE_KEY as Hex;

  if (!honestKey || !sloppyKey) {
    console.error("Missing WORKER_HONEST_PRIVATE_KEY or WORKER_SLOPPY_PRIVATE_KEY in env");
    process.exit(1);
  }

  const honestWorker = new WorkerAgent("honest", honestKey);
  const sloppyWorker = new WorkerAgent("sloppy", sloppyKey);

  await honestWorker.start();
  await sloppyWorker.start();
}

main().catch(console.error);
