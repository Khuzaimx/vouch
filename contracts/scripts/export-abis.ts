import fs from "fs";
import path from "path";

async function main() {
  const contractsDir = path.join(__dirname, "../artifacts/contracts");
  const targetDir = path.join(__dirname, "../../packages/shared/abis");
  fs.mkdirSync(targetDir, { recursive: true });

  const contracts = [
    { name: "TaskEscrow", file: "TaskEscrow.sol/TaskEscrow.json" },
    { name: "VouchValidationRegistry", file: "VouchValidationRegistry.sol/VouchValidationRegistry.json" },
    { name: "DemoRugToken", file: "DemoRugToken.sol/DemoRugToken.json" },
    { name: "IIdentityRegistry", file: "interfaces/IIdentityRegistry.sol/IIdentityRegistry.json" },
    { name: "IReputationRegistry", file: "interfaces/IReputationRegistry.sol/IReputationRegistry.json" },
    { name: "IValidationRegistry", file: "interfaces/IValidationRegistry.sol/IValidationRegistry.json" },
    { name: "IERC20", file: "@openzeppelin/contracts/token/ERC20/IERC20.sol/IERC20.json" }
  ];

  for (const c of contracts) {
    let srcPath = path.join(contractsDir, c.file);
    if (!fs.existsSync(srcPath)) {
      srcPath = path.join(__dirname, "../artifacts", c.file);
    }
    if (fs.existsSync(srcPath)) {
      const data = JSON.parse(fs.readFileSync(srcPath, "utf8"));
      fs.writeFileSync(
        path.join(targetDir, `${c.name}.json`),
        JSON.stringify(data.abi, null, 2)
      );
      console.log(`Exported ABI: ${c.name}.json`);
    } else {
      console.warn(`Artifact not found: ${srcPath}`);
    }
  }
}

main().catch(console.error);

