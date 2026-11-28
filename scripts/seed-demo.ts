import {
  loadDeploymentAddresses,
  getFujiPublicClient,
  hashCanonicalJson,
  TaskEscrowAbi,
  IERC20Abi,
  type TaskSpec
} from "shared";
import { createWalletClient, http, parseUnits, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { avalancheFuji } from "viem/chains";
import dotenv from "dotenv";

dotenv.config({ path: "./services/.env" });

const API_BASE = process.env.PUBLIC_API_BASE_URL || "http://localhost:3001";

async function main() {
  const deployment = loadDeploymentAddresses();
  const relayerKey = process.env.RELAYER_PRIVATE_KEY as Hex;
  const relayerAccount = privateKeyToAccount(relayerKey);
  const client = getFujiPublicClient();
  const wallet = createWalletClient({
    account: relayerAccount,
    chain: avalancheFuji,
    transport: http()
  });

  console.log("[SeedDemo] Starting demo seeding with relayer account:", relayerAccount.address);

  const tasksToSeed = [
    {
      label: "Honest Analyst + Fuji USDC (Pass expected)",
      agentId: deployment.agents.honest.agentId,
      token: deployment.usdc as Address,
      passScore: 70,
      deadlineMinutes: 60
    },
    {
      label: "Honest Analyst + DemoRugToken (Pass expected, high risk noted)",
      agentId: deployment.agents.honest.agentId,
      token: deployment.demoRugToken as Address,
      passScore: 70,
      deadlineMinutes: 60
    },
    {
      label: "Sloppy Analyst + DemoRugToken (Fail expected, capped score)",
      agentId: deployment.agents.sloppy.agentId,
      token: deployment.demoRugToken as Address,
      passScore: 70,
      deadlineMinutes: 60
    },
    {
      label: "Expired Task (Timeout & refund test)",
      agentId: 999, // Unmatched agent so worker ignores it
      token: deployment.usdc as Address,
      passScore: 70,
      deadlineMinutes: 1
    }
  ];

  for (const t of tasksToSeed) {
    console.log(`\n[SeedDemo] Seeding: ${t.label}...`);
    try {
      const specDoc: TaskSpec = {
        type: "vouch.task.token-report.v1",
        chainId: 43113,
        token: t.token,
        createdBy: relayerAccount.address,
        notes: `Seeded demo task: ${t.label}`
      };
      const specHash = hashCanonicalJson(specDoc);

      const artRes = await fetch(`${API_BASE}/artifacts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(specDoc)
      });
      const { uri: specURI } = (await artRes.json()) as any;

      // Submit via API x402 endpoint or createTask
      const res = await fetch(`${API_BASE}/tasks/x402`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Payment": Buffer.from(
            JSON.stringify({
              from: relayerAccount.address,
              value: "1000000",
              nonce: `${Date.now()}-${t.agentId}`
            })
          ).toString("base64")
        },
        body: JSON.stringify({
          agentId: t.agentId,
          token: t.token,
          passScore: t.passScore,
          deadlineMinutes: t.deadlineMinutes
        })
      });

      const data = await res.json();
      console.log(`[SeedDemo] Task created! Response:`, data);
    } catch (e: any) {
      console.warn(`[SeedDemo] Warning for task:`, e.message);
    }
  }

  console.log("\n[SeedDemo] Completed seeding demo tasks!");
}

main().catch(console.error);

