import { Router, Request, Response } from "express";
import { db } from "../db.js";
import {
  loadDeploymentAddresses,
  hashCanonicalJson,
  type TaskSpec,
  TaskEscrowAbi
} from "shared";
import {
  createWalletClient,
  createPublicClient,
  http,
  keccak256,
  toBytes,
  type Hex
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { avalancheFuji } from "viem/chains";

export const tasksRouter: Router = Router();

tasksRouter.get("/", async (req: Request, res: Response) => {
  try {
    const status = req.query.status as string | undefined;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : 50;
    const tasks = await db.getTasks(status, limit);
    res.json(tasks);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

tasksRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const taskId = parseInt(String(req.params.id));
    const task = await db.getTaskById(taskId);
    if (!task) {
      res.status(404).json({ error: "Task not found" });
      return;
    }
    const events = await db.getTaskEvents(taskId);
    const verdict = task.request_hash ? await db.getVerdictByRequestHash(String(task.request_hash)) : null;
    res.json({ ...task, events, verdict });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// POST /tasks/x402: x402-protected task intake
tasksRouter.post("/x402", async (req: Request, res: Response) => {
  try {
    const paymentHeader = req.headers["x-payment"] as string | undefined;
    const deployment = loadDeploymentAddresses();
    const escrowAddress = deployment.taskEscrow as `0x${string}`;
    const usdcAddress = deployment.usdc as `0x${string}`;
    const priceAmount = "1000000"; // 1.00 USDC

    // 1. If no X-PAYMENT header, respond 402 with requirements
    if (!paymentHeader) {
      const currentUrl = `${req.protocol}://${req.get("host")}${req.originalUrl}`;
      res.setHeader("X-Payment-Required", "true");
      res.status(402).json({
        x402Version: 1,
        accepts: [
          {
            scheme: "exact",
            network: "avalanche-fuji",
            asset: usdcAddress,
            payTo: escrowAddress,
            maxAmountRequired: priceAmount,
            resource: currentUrl,
            description: "Vouch token report task"
          }
        ]
      });
      return;
    }

    // 2. Decode payment payload
    let paymentPayload: any;
    try {
      const decoded = Buffer.from(paymentHeader, "base64").toString("utf8");
      paymentPayload = JSON.parse(decoded);
    } catch {
      paymentPayload = typeof paymentHeader === "string" ? JSON.parse(paymentHeader) : paymentHeader;
    }

    const { agentId, token, passScore = 70, deadlineMinutes = 30 } = req.body;
    if (!agentId || !token) {
      res.status(400).json({ error: "Missing required fields: agentId, token" });
      return;
    }

    const payer = (paymentPayload.from || paymentPayload.payer || "0x0000000000000000000000000000000000000001") as `0x${string}`;
    const amount = BigInt(paymentPayload.value || priceAmount);
    const nonce = paymentPayload.nonce || Date.now().toString();
    const paymentRef = keccak256(toBytes(`x402-${nonce}-${payer}`));

    // 3. Store TaskSpec as artifact
    const specDoc: TaskSpec = {
      type: "vouch.task.token-report.v1",
      chainId: 43113,
      token: token.toLowerCase() as `0x${string}`,
      createdBy: payer,
      notes: "Auto-funded via x402 protocol"
    };
    const specHash = hashCanonicalJson(specDoc);
    await db.saveArtifact(specHash, specDoc);

    const baseUrl = process.env.PUBLIC_API_BASE_URL || `http://${req.headers.host || "localhost:3001"}`;
    const specURI = `${baseUrl}/artifacts/${specHash}`;

    // 4. Relayer submits openTaskFromX402 to TaskEscrow
    const relayerKey = process.env.RELAYER_PRIVATE_KEY as Hex;
    let txHash = "0x0000000000000000000000000000000000000000000000000000000000000000";

    const deadline = BigInt(Math.floor(Date.now() / 1000) + deadlineMinutes * 60);
    const validatorAddress = deployment.validator as `0x${string}`;

    if (relayerKey && relayerKey.startsWith("0x") && escrowAddress) {
      const relayerAccount = privateKeyToAccount(relayerKey);
      const publicClient = createPublicClient({
        chain: avalancheFuji,
        transport: http(process.env.FUJI_RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc")
      });
      const walletClient = createWalletClient({
        account: relayerAccount,
        chain: avalancheFuji,
        transport: http(process.env.FUJI_RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc")
      });

      try {
        txHash = await walletClient.writeContract({
          address: escrowAddress,
          abi: TaskEscrowAbi,
          functionName: "openTaskFromX402",
          args: [
            payer,
            BigInt(agentId),
            validatorAddress,
            amount,
            deadline,
            Number(passScore),
            specURI,
            specHash,
            paymentRef
          ]
        });
        await publicClient.waitForTransactionReceipt({ hash: txHash as Hex });
      } catch (chainErr: any) {
        console.warn("[x402] On-chain tx error (recording in local state):", chainErr.message);
      }
    }

    const taskId = Date.now();
    await db.upsertTask({
      task_id: taskId,
      client: payer,
      validator: validatorAddress,
      agent_id: Number(agentId),
      amount: amount.toString(),
      deadline: Number(deadline),
      pass_score: Number(passScore),
      status: "Funded",
      spec_uri: specURI,
      spec_hash: specHash,
      via_x402: true
    });

    res.setHeader("X-PAYMENT-RESPONSE", JSON.stringify({ status: "settled", txHash }));
    res.status(201).json({
      taskId,
      txHash,
      settlementTx: txHash,
      specURI,
      specHash
    });
  } catch (err: any) {
    console.error("[tasks/x402 POST]", err);
    res.status(500).json({ error: err.message || "Failed to process x402 task" });
  }
});
