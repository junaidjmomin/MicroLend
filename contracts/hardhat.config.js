require("@nomicfoundation/hardhat-toolbox");

const localTestsOnly = process.env.MICROLEND_LOCAL_TESTS === "1";
if (!localTestsOnly) {
  require("dotenv").config();
}

const privateKey = localTestsOnly ? undefined : process.env.PRIVATE_KEY?.trim();

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  defaultNetwork: "hardhat",
  solidity: {
    version: "0.8.27",
    settings: {
      viaIR: true,
      evmVersion: "cancun",
      optimizer: {
        enabled: true,
        runs: 200,
      },
    },
  },
  networks: localTestsOnly ? { hardhat: {} } : {
    hardhat: {},
    sepolia: {
      url: process.env.SEPOLIA_RPC_URL || "",
      accounts: privateKey ? [privateKey] : [],
    },
  },
  etherscan: localTestsOnly ? {} : {
    apiKey: process.env.ETHERSCAN_API_KEY || "",
  },
};
