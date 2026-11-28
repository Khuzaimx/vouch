import { ethers } from "hardhat";
import fs from "fs";
import path from "path";

// Points each registered agent's ERC-8004 agentURI at the public API, e.g.
//   PUBLIC_API_BASE_URL=https://vouch.example.com/api npx hardhat run scripts/update-agent-uris.ts --network fuji
// Each agent signs with its own wallet, because only the owner can change its URI.

const identityAbi = [
  "function setAgentURI(uint256 agentId, string newURI) external",
  "function tokenURI(uint256 tokenId) external view returns (string)",
];

async function main() {
  const base = process.env.PUBLIC_API_BASE_URL;
  if (!base || base.includes("localhost")) throw new Error("Set PUBLIC_API_BASE_URL to the public API URL");

  const fuji = JSON.parse(fs.readFileSync(path.join(__dirname, "../../deployments/fuji.json"), "utf8"));
  const env = fs.readFileSync(path.join(__dirname, "../../services/.env"), "utf8");

  for (const slug of ["honest", "sloppy"] as const) {
    const keyName = slug === "honest" ? "WORKER_HONEST_PRIVATE_KEY" : "WORKER_SLOPPY_PRIVATE_KEY";
    const key = env.match(new RegExp(`^${keyName}=(0x[a-fA-F0-9]{64})\\s*$`, "m"))?.[1];
    if (!key) throw new Error(`${keyName} not found in services/.env`);
    const wallet = new ethers.Wallet(key, ethers.provider);
    const identity = new ethers.Contract(fuji.identityRegistry, identityAbi, wallet);
    const agentId = fuji.agents[slug].agentId;
    const uri = `${base.replace(/\/$/, "")}/agents/${slug}/registration.json`;

    const current = await identity.tokenURI(agentId).catch(() => "");
    if (current === uri) {
      console.log(`${slug} (agentId ${agentId}): already ${uri}`);
      continue;
    }
    const tx = await identity.setAgentURI(agentId, uri);
    await tx.wait();
    console.log(`${slug} (agentId ${agentId}): ${uri} (tx ${tx.hash})`);
  }
}

main().catch((err) => {
  console.error("Updating agent URIs failed:", err);
  process.exit(1);
});
