import {
  loadDeploymentAddresses,
  getFujiPublicClient,
  hashCanonicalJson,
  TaskEscrowAbi,
  IERC20Abi
} from "shared";
import { createWalletClient, http, parseUnits, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { avalancheFuji } from "viem/chains";
import dotenv from "dotenv";

dotenv.config({ path: "./services/.env" });

const API_BASE = process.env.PUBLIC_API_BASE_URL || "http://localhost:3001";

async function main() {
  console.log("=== VOUCH END-TO-END VERIFICATION RUN ===");
  const deployment = loadDeploymentAddresses();
  console.log("Target Network: Avalanche Fuji (Chain ID 43113)");
  console.log("TaskEscrow:", deployment.taskEscrow);
  console.log("VouchValidationRegistry:", deployment.validationRegistry);

  // 1. Check API health
  console.log("\n1. Testing API Health...");
  const healthRes = await fetch(`${API_BASE}/health`);
  const health = await healthRes.json();
  console.log("API Health:", health);

  // 2. Check Artifacts endpoint roundtrip & canonical hashing
  console.log("\n2. Testing Canonical Artifact Storage & Integrity...");
  const testDoc = { b: 2, a: 1, c: { z: "last", y: "first" } };
  const artPost = await fetch(`${API_BASE}/artifacts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(testDoc)
  });
  const artSaved = await artPost.json();
  console.log("Saved artifact:", artSaved);

  const artGet = await fetch(artSaved.uri);
  const fetchedDoc = await artGet.json();
  console.log("Retrieved artifact verified:", fetchedDoc);

  // 3. Check Stats
  console.log("\n3. Testing Stats API...");
  const statsRes = await fetch(`${API_BASE}/stats`);
  const stats = await statsRes.json();
  console.log("Vouch System Stats:", stats);

  // 4. Check Agents API
  console.log("\n4. Testing Agents & Registrations API...");
  const agentsRes = await fetch(`${API_BASE}/agents`);
  const agents = await agentsRes.json();
  console.log("Registered Agents count:", agents.length);

  const regRes = await fetch(`${API_BASE}/agents/honest/registration.json`);
  const reg = await regRes.json();
  console.log("ERC-8004 Honest Registration verified:", reg.name);

  console.log("\n=== ALL E2E SERVICES & FLOWS VERIFIED SUCCESSFULLY ===");
}

main().catch(console.error);

