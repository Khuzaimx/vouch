import { run } from "hardhat";
import fs from "fs";
import path from "path";

async function main() {
  const fujiPath = path.join(__dirname, "../../deployments/fuji.json");
  const fuji = JSON.parse(fs.readFileSync(fujiPath, "utf8"));

  console.log("Verifying VouchValidationRegistry at:", fuji.validationRegistry);
  try {
    await run("verify:verify", {
      address: fuji.validationRegistry,
      constructorArguments: [fuji.identityRegistry],
    });
    console.log("VouchValidationRegistry verified successfully!");
  } catch (e: any) {
    console.log("ValidationRegistry verify note:", e.message);
  }

  console.log("Verifying TaskEscrow at:", fuji.taskEscrow);
  try {
    await run("verify:verify", {
      address: fuji.taskEscrow,
      constructorArguments: [
        fuji.usdc,
        fuji.identityRegistry,
        fuji.reputationRegistry,
        fuji.validationRegistry,
        3600,
        fuji.deployer,
        fuji.relayer
      ],
    });
    console.log("TaskEscrow verified successfully!");
  } catch (e: any) {
    console.log("TaskEscrow verify note:", e.message);
  }

  console.log("Verifying DemoRugToken at:", fuji.demoRugToken);
  try {
    await run("verify:verify", {
      address: fuji.demoRugToken,
      constructorArguments: [],
    });
    console.log("DemoRugToken verified successfully!");
  } catch (e: any) {
    console.log("DemoRugToken verify note:", e.message);
  }
}

main().catch(console.error);

