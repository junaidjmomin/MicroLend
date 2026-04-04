const hre = require("hardhat");

async function main() {
  console.log("Deploying MicroLendCore...");

  const MicroLendCore = await hre.ethers.getContractFactory("MicroLendCore");
  const microLendCore = await MicroLendCore.deploy();

  await microLendCore.waitForDeployment();

  const address = await microLendCore.getAddress();
  console.log("MicroLendCore deployed to:", address);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
