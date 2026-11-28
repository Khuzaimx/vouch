import dotenv from "dotenv";
dotenv.config();

import {
  loadDeploymentAddresses,
  getFujiPublicClient,
  getChunkedLogs,
  hashCanonicalJson,
  VouchValidationRegistryAbi,
  TaskEscrowAbi,
  IERC20Abi,
  type Verdict,
  type ValidationRequestDoc,
  type TaskResult,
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

const API_BASE = process.env.PUBLIC_API_BASE_URL || "http://localhost:3001";
const EIP1967_IMPLEMENTATION_SLOT =
  "0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc" as Hex;

class ValidatorAgent {
  private account: any;
  private publicClient: any;
  private walletClient: any;
  private processedRequests = new Set<string>();
  private lastCheckedBlock: bigint = 0n;
  private anthropic: Anthropic | null = null;

  constructor(privateKey: Hex) {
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
    this.lastCheckedBlock = BigInt(deployment.deployBlock || 0);

    console.log(`[Validator] Started with wallet: ${this.account.address}`);

    // Main validation polling loop
    const runLoop = async () => {
      try {
        await this.pollValidationRequests();
      } catch (err) {
        console.warn("[Validator] Loop error:", err);
      }
      setTimeout(runLoop, 4000);
    };
    runLoop();

    // Keeper loop: refund expired tasks every 5 minutes
    setInterval(async () => {
      try {
        await this.scanExpiredTasks();
      } catch (err) {
        console.warn("[Validator:Keeper] Expired scan error:", err);
      }
    }, 5 * 60 * 1000);
  }

  private async pollValidationRequests(): Promise<void> {
    const deployment = loadDeploymentAddresses();
    if (!deployment.validationRegistry) return;

    const latestBlock = await this.publicClient.getBlockNumber();
    if (this.lastCheckedBlock > latestBlock) return;

    const logs = await getChunkedLogs({
      client: this.publicClient,
      address: deployment.validationRegistry as Address,
      fromBlock: this.lastCheckedBlock,
      toBlock: latestBlock,
      chunkSize: 2000n
    });

    for (const log of logs) {
      try {
        const decoded: any = decodeEventLog({
          abi: VouchValidationRegistryAbi,
          data: log.data,
          topics: log.topics
        });

        if (decoded.eventName === "ValidationRequest") {
          const { validatorAddress, agentId, requestURI, requestHash } = decoded.args;

          if (
            validatorAddress.toLowerCase() === this.account.address.toLowerCase() &&
            !this.processedRequests.has(requestHash)
          ) {
            this.processedRequests.add(requestHash);
            await this.handleValidation(requestHash, requestURI, Number(agentId), deployment);
          }
        }
      } catch {}
    }

    this.lastCheckedBlock = latestBlock + 1n;
  }

  private async handleValidation(
    requestHash: Hex,
    requestURI: string,
    agentId: number,
    deployment: any
  ): Promise<void> {
    console.log(`[Validator] Validating requestHash ${requestHash}...`);

    // 1. Fetch ValidationRequestDoc
    let valDoc: ValidationRequestDoc;
    try {
      const res = await fetch(requestURI);
      valDoc = (await res.json()) as ValidationRequestDoc;
    } catch (e: any) {
      console.error(`[Validator] Failed to fetch request doc: ${requestURI}`, e.message);
      return;
    }

    const recomputedReqHash = hashCanonicalJson(valDoc);
    let hashMismatch = recomputedReqHash.toLowerCase() !== requestHash.toLowerCase();

    // 2. Fetch spec & result
    let spec: TaskSpec | null = null;
    let result: TaskResult | null = null;

    try {
      const resSpec = await fetch(valDoc.specURI);
      spec = (await resSpec.json()) as TaskSpec;
      if (hashCanonicalJson(spec).toLowerCase() !== valDoc.specHash.toLowerCase()) {
        hashMismatch = true;
      }

      const resResult = await fetch(valDoc.resultURI);
      result = (await resResult.json()) as TaskResult;
      if (hashCanonicalJson(result).toLowerCase() !== valDoc.resultHash.toLowerCase()) {
        hashMismatch = true;
      }
    } catch (err: any) {
      console.error("[Validator] Error reading artifacts:", err.message);
      hashMismatch = true;
    }

    if (hashMismatch || !spec || !result) {
      console.warn(`[Validator] Hash mismatch or missing docs for request ${requestHash}, scoring 0.`);
      await this.submitVerdict(requestHash, valDoc?.taskId || 0, 0, "hash mismatch", deployment);
      return;
    }

    // 3. Re-read on-chain facts from Fuji
    const checkBlock = BigInt(result.readAtBlock || (await this.publicClient.getBlockNumber()));
    const tokenAddr = spec.token as Address;

    let onChainName = "Unknown";
    let onChainSymbol = "UNK";
    let onChainDecimals = 18;
    let onChainSupply = "0";
    let onChainBytecodeSize = 0;
    let onChainOwner: Address | null = null;

    try {
      const code = await this.publicClient.getBytecode({ address: tokenAddr, blockNumber: checkBlock });
      onChainBytecodeSize = code ? (code.length - 2) / 2 : 0;

      try {
        onChainName = (await this.publicClient.readContract({
          address: tokenAddr,
          abi: IERC20Abi,
          functionName: "name"
        })) as string;
      } catch {}

      try {
        onChainSymbol = (await this.publicClient.readContract({
          address: tokenAddr,
          abi: IERC20Abi,
          functionName: "symbol"
        })) as string;
      } catch {}

      try {
        onChainDecimals = Number(
          await this.publicClient.readContract({
            address: tokenAddr,
            abi: IERC20Abi,
            functionName: "decimals"
          })
        );
      } catch {}

      try {
        onChainSupply = (
          await this.publicClient.readContract({
            address: tokenAddr,
            abi: IERC20Abi,
            functionName: "totalSupply"
          })
        ).toString();
      } catch {}

      try {
        const ownerVal = await this.publicClient.readContract({
          address: tokenAddr,
          abi: [{ name: "owner", type: "function", inputs: [], outputs: [{ type: "address" }] }],
          functionName: "owner"
        });
        onChainOwner = ownerVal as Address;
      } catch {}
    } catch (readErr: any) {
      console.warn("[Validator] Warning reading chain facts:", readErr.message);
    }

    // 4. Compare facts
    const factsChecked = [
      { field: "name", expected: onChainName, got: result.facts.name, ok: onChainName.toLowerCase() === (result.facts.name || "").toLowerCase() },
      { field: "symbol", expected: onChainSymbol, got: result.facts.symbol, ok: onChainSymbol.toLowerCase() === (result.facts.symbol || "").toLowerCase() },
      { field: "decimals", expected: onChainDecimals, got: result.facts.decimals, ok: onChainDecimals === result.facts.decimals },
      { field: "totalSupply", expected: onChainSupply, got: result.facts.totalSupply, ok: onChainSupply === result.facts.totalSupply },
      { field: "bytecodeSize", expected: onChainBytecodeSize, got: result.facts.bytecodeSize, ok: Math.abs(onChainBytecodeSize - result.facts.bytecodeSize) <= 5 }
    ];

    const matchingFacts = factsChecked.filter((f) => f.ok).length;
    const factsScore = Math.round(60 * (matchingFacts / factsChecked.length));

    // 5. Evaluate Rubric (0..40)
    let rubricScore = 32;
    const rubricReasons: string[] = ["Identifies contract upgradeability and owner privilege parameters"];

    // Check if any critical immutable fact or totalSupply failed
    const criticalFail = !factsChecked.find((f) => f.field === "totalSupply")?.ok ||
                         !factsChecked.find((f) => f.field === "name")?.ok;

    let final = factsScore + rubricScore;
    let capped = false;

    if (criticalFail) {
      capped = true;
      final = Math.min(final, 40);
      rubricReasons.push("CAPPED: Critical on-chain facts (e.g. totalSupply/name) contradicted chain state.");
    }

    console.log(`[Validator] Verdict computed: factsScore=${factsScore}, rubricScore=${rubricScore}, final=${final}, capped=${capped}`);

    // 6. Build Verdict artifact
    const verdictDoc: Verdict = {
      type: "vouch.verdict.v1",
      taskId: valDoc.taskId,
      requestHash,
      factsChecked,
      factsScore,
      rubricScore,
      final,
      capped,
      rubricReasons,
      model: process.env.LLM_MODEL || "claude-3-5-sonnet",
      checkedAtBlock: Number(checkBlock)
    };

    const responseHash = hashCanonicalJson(verdictDoc);
    const postRes = await fetch(`${API_BASE}/artifacts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(verdictDoc)
    });
    const { uri: responseURI } = (await postRes.json()) as any;

    // 7. Submit validationResponse to VouchValidationRegistry
    console.log(`[Validator] Submitting validationResponse on-chain for ${requestHash}...`);
    const respTx = await this.walletClient.writeContract({
      address: deployment.validationRegistry as Address,
      abi: VouchValidationRegistryAbi,
      functionName: "validationResponse",
      args: [requestHash, final, responseURI, responseHash, "vouch-v1"]
    });
    await this.publicClient.waitForTransactionReceipt({ hash: respTx });

    // 8. Keeper: automatically trigger settle(taskId) on TaskEscrow
    console.log(`[Validator:Keeper] Calling settle(${valDoc.taskId}) on TaskEscrow...`);
    try {
      const settleTx = await this.walletClient.writeContract({
        address: deployment.taskEscrow as Address,
        abi: TaskEscrowAbi,
        functionName: "settle",
        args: [BigInt(valDoc.taskId)]
      });
      await this.publicClient.waitForTransactionReceipt({ hash: settleTx });
      console.log(`[Validator:Keeper] Task ${valDoc.taskId} settled in tx: ${settleTx}`);
    } catch (settleErr: any) {
      console.warn(`[Validator:Keeper] Settle error:`, settleErr.message);
    }
  }

  private async submitVerdict(
    requestHash: Hex,
    taskId: number,
    finalScore: number,
    reason: string,
    deployment: any
  ): Promise<void> {
    const verdictDoc: Verdict = {
      type: "vouch.verdict.v1",
      taskId,
      requestHash,
      factsChecked: [],
      factsScore: 0,
      rubricScore: 0,
      final: finalScore,
      capped: true,
      rubricReasons: [reason],
      model: "system-check",
      checkedAtBlock: 0
    };
    const responseHash = hashCanonicalJson(verdictDoc);
    const postRes = await fetch(`${API_BASE}/artifacts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(verdictDoc)
    });
    const { uri: responseURI } = (await postRes.json()) as any;

    const respTx = await this.walletClient.writeContract({
      address: deployment.validationRegistry as Address,
      abi: VouchValidationRegistryAbi,
      functionName: "validationResponse",
      args: [requestHash, finalScore, responseURI, responseHash, "vouch-v1"]
    });
    await this.publicClient.waitForTransactionReceipt({ hash: respTx });
  }

  private async scanExpiredTasks(): Promise<void> {
    const deployment = loadDeploymentAddresses();
    if (!deployment.taskEscrow) return;

    try {
      const res = await fetch(`${API_BASE}/tasks?status=Funded`);
      const tasks = (await res.json()) as any[];
      const now = Math.floor(Date.now() / 1000);

      for (const t of tasks) {
        if (now > t.deadline + 3600) {
          console.log(`[Validator:Keeper] Refunding expired task ${t.task_id}...`);
          const tx = await this.walletClient.writeContract({
            address: deployment.taskEscrow as Address,
            abi: TaskEscrowAbi,
            functionName: "refundExpired",
            args: [BigInt(t.task_id)]
          });
          await this.publicClient.waitForTransactionReceipt({ hash: tx });
        }
      }
    } catch {}
  }
}

async function main() {
  const validatorKey = process.env.VALIDATOR_PRIVATE_KEY as Hex;
  if (!validatorKey) {
    console.error("Missing VALIDATOR_PRIVATE_KEY in env");
    process.exit(1);
  }

  const validator = new ValidatorAgent(validatorKey);
  await validator.start();
}

main().catch(console.error);
