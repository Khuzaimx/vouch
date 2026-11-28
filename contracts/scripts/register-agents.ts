import { ethers } from "hardhat";
import fs from "fs";
import path from "path";

// Registers the honest and sloppy worker wallets in the official ERC-8004 IdentityRegistry
// and writes the real agentIds (read from the Registered event) into deployments/fuji.json.
// Safe to re-run: an agent whose recorded agentId is already owned by its wallet is skipped.

const identityAbi = [
  "function register(string agentURI) external returns (uint256 agentId)",
  "function ownerOf(uint256 tokenId) external view returns (address)",
  "event Registered(uint256 indexed agentId, string agentURI, address indexed owner)",
];

function readKey(env: string, name: string): string {
  const match = env.match(new RegExp(`^${name}=(0x[a-fA-F0-9]{64})\\s*$`, "m"));
  if (!match) throw new Error(`${name} not found in services/.env`);
  return match[1];
}

async function main() {
  const fujiPath = path.join(__dirname, "../../deployments/fuji.json");
  const fuji = JSON.parse(fs.readFileSync(fujiPath, "utf8"));
  const servicesEnv = fs.readFileSync(path.join(__dirname, "../../services/.env"), "utf8");
  const publicApiUrl = process.env.PUBLIC_API_BASE_URL || "http://localhost:3001";

  fuji.agents = fuji.agents ?? {};
  fuji.validator = new ethers.Wallet(readKey(servicesEnv, "VALIDATOR_PRIVATE_KEY")).address;

  for (const slug of ["honest", "sloppy"] as const) {
    const wallet = new ethers.Wallet(
      readKey(servicesEnv, slug === "honest" ? "WORKER_HONEST_PRIVATE_KEY" : "WORKER_SLOPPY_PRIVATE_KEY"),
      ethers.provider,
    );
    const identity = new ethers.Contract(fuji.identityRegistry, identityAbi, wallet);

    const recorded = fuji.agents[slug];
    if (recorded?.wallet === wallet.address && recorded?.registerTx) {
      try {
        if ((await identity.ownerOf(recorded.agentId)) === wallet.address) {
          console.log(`${slug}: already registered as agentId ${recorded.agentId}, skipping`);
          continue;
        }
      } catch {
        // not owned any more; register again below
      }
    }

    const agentURI = `${publicApiUrl}/agents/${slug}/registration.json`;
    console.log(`${slug}: registering ${wallet.address} with ${agentURI}`);
    const tx = await identity.register(agentURI);
    const receipt = await tx.wait();

    let agentId: bigint | null = null;
    for (const log of receipt.logs) {
      try {
        const parsed = identity.interface.parseLog(log);
        if (parsed?.name === "Registered") agentId = parsed.args.agentId as bigint;
      } catch {
        // log from another event signature
      }
    }
    if (agentId === null) throw new Error(`${slug}: no Registered event in ${receipt.hash}`);

    fuji.agents[slug] = { agentId: Number(agentId), wallet: wallet.address, registerTx: receipt.hash };
    console.log(`${slug}: agentId ${agentId} (tx ${receipt.hash})`);
    fs.writeFileSync(fujiPath, JSON.stringify(fuji, null, 2));
  }

  fs.writeFileSync(fujiPath, JSON.stringify(fuji, null, 2));
  console.log("Agents registered and saved to deployments/fuji.json");
}

main().catch((err) => {
  console.error("Agent registration error:", err);
  process.exit(1);
});
