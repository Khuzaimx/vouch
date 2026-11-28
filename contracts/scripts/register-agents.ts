import { ethers } from "hardhat";
import fs from "fs";
import path from "path";

async function main() {
  const fujiPath = path.join(__dirname, "../../deployments/fuji.json");
  const fuji = JSON.parse(fs.readFileSync(fujiPath, "utf8"));

  const identityAbi = [
    "function register(string memory agentURI) external returns (uint256 agentId)",
    "function ownerOf(uint256 tokenId) external view returns (address)",
    "function getAgentWallet(uint256 agentId) external view returns (address)"
  ];

  const servicesEnvPath = path.join(__dirname, "../../services/.env");
  const servicesEnv = fs.readFileSync(servicesEnvPath, "utf8");

  const honestKeyMatch = servicesEnv.match(/WORKER_HONEST_PRIVATE_KEY=(0x[a-fA-F0-9]{64})/);
  const sloppyKeyMatch = servicesEnv.match(/WORKER_SLOPPY_PRIVATE_KEY=(0x[a-fA-F0-9]{64})/);

  if (!honestKeyMatch || !sloppyKeyMatch) {
    throw new Error("Worker private keys not found in services/.env");
  }

  const publicApiUrl = process.env.PUBLIC_API_BASE_URL || "http://localhost:3001";

  // Register honest agent
  const honestWallet = new ethers.Wallet(honestKeyMatch[1], ethers.provider);
  console.log("Registering honest agent with wallet:", honestWallet.address);
  const identityHonest = new ethers.Contract(fuji.identityRegistry, identityAbi, honestWallet);
  const honestURI = `${publicApiUrl}/agents/honest/registration.json`;
  const txHonest = await identityHonest.register(honestURI);
  const receiptHonest = await txHonest.wait();
  console.log("Honest agent registered in tx:", receiptHonest.hash);

  // Register sloppy agent
  const sloppyWallet = new ethers.Wallet(sloppyKeyMatch[1], ethers.provider);
  console.log("Registering sloppy agent with wallet:", sloppyWallet.address);
  const identitySloppy = new ethers.Contract(fuji.identityRegistry, identityAbi, sloppyWallet);
  const sloppyURI = `${publicApiUrl}/agents/sloppy/registration.json`;
  const txSloppy = await identitySloppy.register(sloppyURI);
  const receiptSloppy = await txSloppy.wait();
  console.log("Sloppy agent registered in tx:", receiptSloppy.hash);

  // Extract agentIds from events or query
  // Save into fuji.json
  fs.writeFileSync(fujiPath, JSON.stringify(fuji, null, 2));
  console.log("Agents registered!");
}

main().catch((err) => {
  console.error("Agent registration error:", err);
  process.exit(1);
});

