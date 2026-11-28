// Posts real, wallet-funded demo tasks on Avalanche Fuji:
//   1. honest agent  + Fuji USDC      -> should pass and get paid
//   2. sloppy agent  + DemoRugToken   -> should be caught and refunded
// The client wallet (CLIENT_PRIVATE_KEY) approves USDC and calls createTask, like "Pay from wallet".
// Run from the repo root with the API, worker and validator already running:
//   node --env-file=services/.env scripts/run-demo.mjs
import { createPublicClient, createWalletClient, http, parseUnits } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { avalancheFuji } from "viem/chains";
import {
  loadDeploymentAddresses,
  hashCanonicalJson,
  TaskEscrowAbi,
  IERC20Abi,
} from "../packages/shared/dist/index.js";

const API = process.env.PUBLIC_API_BASE_URL || "http://localhost:3001";
const rpc = process.env.FUJI_RPC_URL || "https://api.avax-test.network/ext/bc/C/rpc";
const key = process.env.CLIENT_PRIVATE_KEY;
if (!key) throw new Error("CLIENT_PRIVATE_KEY missing in services/.env");

const d = loadDeploymentAddresses();
const account = privateKeyToAccount(key);
const pub = createPublicClient({ chain: avalancheFuji, transport: http(rpc) });
const wallet = createWalletClient({ account, chain: avalancheFuji, transport: http(rpc) });
const amount = parseUnits(process.env.DEMO_TASK_USDC || "1", 6);

const tasks = [
  { label: "honest + USDC", agentId: d.agents.honest.agentId, token: d.usdc },
  { label: "sloppy + DemoRugToken", agentId: d.agents.sloppy.agentId, token: d.demoRugToken },
];

const balance = await pub.readContract({ address: d.usdc, abi: IERC20Abi, functionName: "balanceOf", args: [account.address] });
console.log(`Client ${account.address} has ${Number(balance) / 1e6} USDC`);
if (balance < amount * BigInt(tasks.length)) throw new Error("Not enough test USDC for the demo tasks");

const approveTx = await wallet.writeContract({
  address: d.usdc, abi: IERC20Abi, functionName: "approve", args: [d.taskEscrow, amount * BigInt(tasks.length)],
});
await pub.waitForTransactionReceipt({ hash: approveTx });
console.log(`Approved escrow: ${approveTx}`);

for (const t of tasks) {
  const spec = {
    type: "vouch.task.token-report.v1",
    chainId: 43113,
    token: t.token.toLowerCase(),
    createdBy: account.address,
    notes: `Demo task: ${t.label}`,
  };
  const res = await fetch(`${API}/artifacts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(spec),
  });
  if (!res.ok) throw new Error(`Storing spec failed: ${res.status} ${await res.text()}`);
  const { uri, hash } = await res.json();
  if (hash !== hashCanonicalJson(spec)) throw new Error("Spec hash from API does not match local hash");

  const deadline = BigInt(Math.floor(Date.now() / 1000) + 30 * 60);
  const tx = await wallet.writeContract({
    address: d.taskEscrow,
    abi: TaskEscrowAbi,
    functionName: "createTask",
    args: [BigInt(t.agentId), d.validator, amount, deadline, 70, uri, hash],
  });
  await pub.waitForTransactionReceipt({ hash: tx });
  console.log(`Task posted (${t.label}): ${tx}`);
}
console.log("Done. Watch worker.log and validator.log for submit, validate and settle.");
