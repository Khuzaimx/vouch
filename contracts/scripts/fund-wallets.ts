import { ethers } from "hardhat";
import fs from "fs";
import path from "path";

// Tops up every service wallet with test AVAX from the deployer, so only the deployer
// needs a faucet trip. Wallets that already hold the target amount are skipped.

const TARGETS: Record<string, string> = {
  // Sized for a single 0.5 AVAX faucet drip: ~0.25 out, the rest stays for deployment.
  RELAYER_PRIVATE_KEY: "0.04",
  WORKER_HONEST_PRIVATE_KEY: "0.05",
  WORKER_SLOPPY_PRIVATE_KEY: "0.05",
  VALIDATOR_PRIVATE_KEY: "0.08",
  CLIENT_PRIVATE_KEY: "0.03",
};

async function main() {
  const [deployer] = await ethers.getSigners();
  const env = fs.readFileSync(path.join(__dirname, "../../services/.env"), "utf8");

  console.log("Deployer", deployer.address, ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "AVAX");

  for (const [name, amount] of Object.entries(TARGETS)) {
    const key = env.match(new RegExp(`^${name}=(0x[a-fA-F0-9]{64})\\s*$`, "m"))?.[1];
    if (!key) {
      console.log(`${name}: not set in services/.env, skipping`);
      continue;
    }
    const address = new ethers.Wallet(key).address;
    const target = ethers.parseEther(amount);
    const balance = await ethers.provider.getBalance(address);
    if (balance >= target) {
      console.log(`${name.replace("_PRIVATE_KEY", "")} ${address}: has ${ethers.formatEther(balance)}, skipping`);
      continue;
    }
    const tx = await deployer.sendTransaction({ to: address, value: target - balance });
    await tx.wait();
    console.log(`${name.replace("_PRIVATE_KEY", "")} ${address}: sent ${ethers.formatEther(target - balance)} AVAX (tx ${tx.hash})`);
  }

  console.log("Deployer left with", ethers.formatEther(await ethers.provider.getBalance(deployer.address)), "AVAX");
}

main().catch((err) => {
  console.error("Funding failed:", err);
  process.exit(1);
});
