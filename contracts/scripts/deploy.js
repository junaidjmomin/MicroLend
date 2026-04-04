const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const deployer = (await hre.ethers.getSigners())[0];
  console.log("Deployer:", deployer.address);

  // ── 1. Deploy MicroLendCore ───────────────────
  console.log("\n📦 Deploying MicroLendCore...");
  const MicroLendCore = await hre.ethers.getContractFactory("MicroLendCore");
  const core = await MicroLendCore.deploy();
  await core.waitForDeployment();
  const coreAddress = await core.getAddress();
  console.log("✅ MicroLendCore deployed to:", coreAddress);

  // ── 2. Deploy MicroLendSBT ────────────────────
  console.log("\n📦 Deploying MicroLendSBT...");
  const MicroLendSBT = await hre.ethers.getContractFactory("MicroLendSBT");
  const sbt = await MicroLendSBT.deploy(coreAddress);
  await sbt.waitForDeployment();
  const sbtAddress = await sbt.getAddress();
  console.log("✅ MicroLendSBT deployed to:", sbtAddress);

  // ── 3. Link SBT to Core ───────────────────────
  console.log("\n🔗 Linking SBT contract to Core...");
  const tx = await core.setSBTContract(sbtAddress);
  await tx.wait();
  console.log("✅ SBT contract linked.");

  // ── 4. Update frontend .env.local ─────────────
  const envPath = path.join(__dirname, "../../frontend/.env.local");
  if (fs.existsSync(envPath)) {
    let envContent = fs.readFileSync(envPath, "utf8");

    // Update or add NEXT_PUBLIC_CONTRACT_ADDRESS
    if (envContent.includes("NEXT_PUBLIC_CONTRACT_ADDRESS=")) {
      envContent = envContent.replace(
        /NEXT_PUBLIC_CONTRACT_ADDRESS=.*/,
        `NEXT_PUBLIC_CONTRACT_ADDRESS=${coreAddress}`
      );
    } else {
      envContent += `\nNEXT_PUBLIC_CONTRACT_ADDRESS=${coreAddress}`;
    }

    // Update or add NEXT_PUBLIC_SBT_ADDRESS
    if (envContent.includes("NEXT_PUBLIC_SBT_ADDRESS=")) {
      envContent = envContent.replace(
        /NEXT_PUBLIC_SBT_ADDRESS=.*/,
        `NEXT_PUBLIC_SBT_ADDRESS=${sbtAddress}`
      );
    } else {
      envContent += `\nNEXT_PUBLIC_SBT_ADDRESS=${sbtAddress}`;
    }

    fs.writeFileSync(envPath, envContent);
    console.log("✅ Updated frontend/.env.local");
  }

  // ── 5. Update backend .env ────────────────────
  const backendEnvPath = path.join(__dirname, "../../backend/.env");
  if (fs.existsSync(backendEnvPath)) {
    let envContent = fs.readFileSync(backendEnvPath, "utf8");

    if (envContent.includes("NEXT_PUBLIC_CONTRACT_ADDRESS=")) {
      envContent = envContent.replace(
        /NEXT_PUBLIC_CONTRACT_ADDRESS=.*/,
        `NEXT_PUBLIC_CONTRACT_ADDRESS=${coreAddress}`
      );
    }

    fs.writeFileSync(backendEnvPath, envContent);
    console.log("✅ Updated backend/.env");
  }

  // ── 6. Save deployment info ───────────────────
  const deploymentInfo = {
    core: { address: coreAddress },
    sbt: { address: sbtAddress },
    network: hre.network.name,
    deployedAt: new Date().toISOString(),
    deployer: deployer.address,
  };
  fs.writeFileSync(
    path.join(__dirname, "../deployment.json"),
    JSON.stringify(deploymentInfo, null, 2)
  );
  console.log("✅ Saved deployment info to contracts/deployment.json");

  console.log("\n────────────────────────────────────");
  console.log("Core:", coreAddress);
  console.log("SBT: ", sbtAddress);
  console.log("────────────────────────────────────");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
