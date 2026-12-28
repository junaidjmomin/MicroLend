/**
 * blockchain.js — backend signer service
 *
 * The MicroLendCore contract gates createLoanRequest behind:
 *   require(profile.isVerified, "Borrower not verified");
 *   require(amount <= profile.maxLoanCap, "Amount exceeds loan cap");
 *
 * Both fields are only set by onlyOwner functions (registerBorrower /
 * setBorrowerProfile). So after off-chain onboarding the backend must call
 * these on the borrower's behalf using the deployer wallet.
 */

const { ethers } = require('ethers');
require('dotenv').config();

// ── Minimal ABI — only the two owner functions we need ─────────────────────
const ABI = [
  'function registerBorrower(address wallet, bytes32 identityHash) external',
  'function setBorrowerProfile(address wallet, uint256 maxLoanCap, uint256 stakePercent) external',
  'function getBorrowerProfile(address wallet) external view returns (bool isVerified, uint256 maxLoanCap, uint256 stakePercent, uint256 creditTier, uint256 completedLoans, uint256 defaults)',
];

const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS
  || '0x0000000000000000000000000000000000000000';

let _provider = null;
let _signer   = null;
let _contract = null;

function getContract() {
  if (process.env.ENABLE_CHAIN_WRITES !== 'true') {
    throw new Error('Chain writes are disabled; set ENABLE_CHAIN_WRITES=true to opt in');
  }
  if (_contract) return _contract;

  const rpcUrl    = process.env.SEPOLIA_RPC_URL;
  const privateKey = process.env.PRIVATE_KEY;

  if (!rpcUrl || !privateKey) {
    throw new Error('SEPOLIA_RPC_URL and PRIVATE_KEY must be set in backend/.env');
  }

  _provider = new ethers.JsonRpcProvider(rpcUrl);
  _signer   = new ethers.Wallet(
    privateKey.startsWith('0x') ? privateKey : `0x${privateKey}`,
    _provider
  );
  _contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, _signer);
  return _contract;
}

/**
 * Register a borrower on-chain then set their loan cap + stake %.
 * Safe to call multiple times — skips registerBorrower if already verified.
 *
 * @param {string} walletAddress   - borrower's EOA
 * @param {string} identityHash    - bytes32 hex from ZK proof (or zero hash)
 * @param {number} maxLoanCapINR   - Groq-calculated cap in INR
 * @param {number} stakePercent    - 10 | 30 | 60
 * @param {number} ethPriceINR     - current ETH/INR price for conversion
 */
async function registerBorrowerOnChain({
  walletAddress,
  identityHash,
  maxLoanCapINR,
  stakePercent,
  ethPriceINR,
}) {
  const contract = getContract();

  // Convert INR cap → wei  (cap at 0.1 ETH ≈ ₹50,000 for first-time borrowers)
  const maxCapETH = ethPriceINR > 0 ? maxLoanCapINR / ethPriceINR : 0.05;
  const maxCapWei = ethers.parseEther(maxCapETH.toFixed(6));

  // Normalise identityHash to bytes32
  const hashBytes32 = identityHash && ethers.isHexString(identityHash, 32)
    ? identityHash
    : ethers.zeroPadValue(
        identityHash
          ? ethers.hexlify(ethers.toUtf8Bytes(identityHash)).slice(0, 66)
          : '0x00',
        32
      );

  // Check if already registered on-chain to avoid double-registration revert
  let alreadyVerified = false;
  try {
    const profile = await contract.getBorrowerProfile(walletAddress);
    alreadyVerified = profile.isVerified;
  } catch (_) {
    // view call failed — treat as not registered
  }

  if (!alreadyVerified) {
    console.log(`[blockchain] Registering ${walletAddress} on-chain…`);
    const tx1 = await contract.registerBorrower(walletAddress, hashBytes32);
    await tx1.wait();
    console.log(`[blockchain] registerBorrower confirmed: ${tx1.hash}`);
  } else {
    console.log(`[blockchain] ${walletAddress} already verified on-chain, skipping registerBorrower`);
  }

  // Always update the profile in case cap / stake changed
  console.log(`[blockchain] Setting profile: cap=${maxCapWei} wei, stake=${stakePercent}%`);
  const tx2 = await contract.setBorrowerProfile(walletAddress, maxCapWei, stakePercent);
  await tx2.wait();
  console.log(`[blockchain] setBorrowerProfile confirmed: ${tx2.hash}`);

  return { maxCapWei: maxCapWei.toString() };
}

module.exports = { registerBorrowerOnChain };
