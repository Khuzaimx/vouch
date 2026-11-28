import { ethers } from "hardhat";
import fs from "fs";
import path from "path";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying contracts with deployer:", deployer.address);

  const balance = await ethers.provider.getBalance(deployer.address);
  console.log("Deployer balance:", ethers.formatEther(balance), "AVAX");

  const fujiPath = path.join(__dirname, "../../deployments/fuji.json");
  const fuji = JSON.parse(fs.readFileSync(fujiPath, "utf8"));

  // Prefer env: fuji.json may still hold addresses from an older wallet set.
  const relayerAddress = process.env.RELAYER_ADDRESS || fuji.relayer;
  if (!relayerAddress) {
    throw new Error("RELAYER_ADDRESS not specified in env or fuji.json");
  }

  const startBlock = await ethers.provider.getBlockNumber();
  console.log("Current block number:", startBlock);

  // 1. Deploy VouchValidationRegistry
  console.log("Deploying VouchValidationRegistry...");
  const ValidationFactory = await ethers.getContractFactory("VouchValidationRegistry");
  const validationRegistry = await ValidationFactory.deploy(fuji.identityRegistry);
  await validationRegistry.waitForDeployment();
  const validationAddr = await validationRegistry.getAddress();
  console.log("VouchValidationRegistry deployed to:", validationAddr);

  // 2. Deploy TaskEscrow
  console.log("Deploying TaskEscrow...");
  const validationGrace = 3600; // 1 hour
  const EscrowFactory = await ethers.getContractFactory("TaskEscrow");
  const escrow = await EscrowFactory.deploy(
    fuji.usdc,
    fuji.identityRegistry,
    fuji.reputationRegistry,
    validationAddr,
    validationGrace,
    deployer.address,
    relayerAddress
  );
  await escrow.waitForDeployment();
  const escrowAddr = await escrow.getAddress();
  console.log("TaskEscrow deployed to:", escrowAddr);

  // 3. Deploy DemoRugToken
  console.log("Deploying DemoRugToken...");
  const RugFactory = await ethers.getContractFactory("DemoRugToken");
  const rug = await RugFactory.deploy();
  await rug.waitForDeployment();
  const rugAddr = await rug.getAddress();
  console.log("DemoRugToken deployed to:", rugAddr);

  // Update fuji.json
  fuji.validationRegistry = validationAddr;
  fuji.taskEscrow = escrowAddr;
  fuji.demoRugToken = rugAddr;
  fuji.deployBlock = startBlock;
  fuji.deployer = deployer.address;
  fuji.relayer = relayerAddress;
  fuji.deployTxs = {
    validationRegistry: validationRegistry.deploymentTransaction()?.hash ?? null,
    taskEscrow: escrow.deploymentTransaction()?.hash ?? null,
    demoRugToken: rug.deploymentTransaction()?.hash ?? null,
  };

  fs.writeFileSync(fujiPath, JSON.stringify(fuji, null, 2));
  console.log("Updated deployments/fuji.json successfully!");
}

main().catch((err) => {
  console.error("Deployment failed:", err);
  process.exit(1);
});

