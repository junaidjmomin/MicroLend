const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("Deploying MicroLendCore to Sepolia...");
  console.log("Deployer:", (await hre.ethers.getSigners())[0].address);

  const MicroLendCore = await hre.ethers.getContractFactory("MicroLendCore");
  const microLendCore = await MicroLendCore.deploy();

  await microLendCore.waitForDeployment();

  const address = await microLendCore.getAddress();
  console.log("✅ MicroLendCore deployed to:", address);
  console.log("   Sepolia Etherscan:", `https://sepolia.etherscan.io/address/${address}`);

  // Auto-update frontend .env.local with deployed address
  const envPath = path.join(__dirname, "../../frontend/.env.local");
  if (fs.existsSync(envPath)) {
    let envContent = fs.readFileSync(envPath, "utf8");
    envContent = envContent.replace(
      /NEXT_PUBLIC_CONTRACT_ADDRESS=.*/,
      `NEXT_PUBLIC_CONTRACT_ADDRESS=${address}`
    );
    fs.writeFileSync(envPath, envContent);
    console.log("✅ Updated frontend/.env.local with contract address");
  }

  // Save deployment info
  const deploymentInfo = {
    address,
    network: hre.network.name,
    deployedAt: new Date().toISOString(),
    deployer: (await hre.ethers.getSigners())[0].address,
  };
  fs.writeFileSync(
    path.join(__dirname, "../deployment.json"),
    JSON.stringify(deploymentInfo, null, 2)
  );
  console.log("✅ Saved deployment info to contracts/deployment.json");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
