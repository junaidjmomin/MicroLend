import { createPublicClient, http, type Address } from 'viem'
import { sepolia } from 'viem/chains'

export const MICROLEND_ADDRESS = (process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || '0x0000000000000000000000000000000000000000') as `0x${string}`

export const MICROLEND_ABI = [
  {
    "inputs": [],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "inputs": [{ "internalType": "address", "name": "owner", "type": "address" }],
    "name": "OwnableInvalidOwner",
    "type": "error"
  },
  {
    "inputs": [{ "internalType": "address", "name": "account", "type": "address" }],
    "name": "OwnableUnauthorizedAccount",
    "type": "error"
  },
  { "inputs": [], "name": "ReentrancyGuardReentrantCall", "type": "error" },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "address", "name": "wallet", "type": "address" },
      { "indexed": false, "internalType": "bytes32", "name": "identityHash", "type": "bytes32" }
    ],
    "name": "BorrowerRegistered",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "uint256", "name": "loanId", "type": "uint256" },
      { "indexed": true, "internalType": "address", "name": "borrower", "type": "address" },
      { "indexed": false, "internalType": "uint256", "name": "installmentsMissed", "type": "uint256" }
    ],
    "name": "DefaultMarked",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "uint256", "name": "loanId", "type": "uint256" },
      { "indexed": true, "internalType": "address", "name": "borrower", "type": "address" },
      { "indexed": false, "internalType": "uint256", "name": "amount", "type": "uint256" },
      { "indexed": false, "internalType": "uint256", "name": "installmentsPaid", "type": "uint256" }
    ],
    "name": "EMIRepaid",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "uint256", "name": "loanId", "type": "uint256" },
      { "indexed": true, "internalType": "address", "name": "borrower", "type": "address" },
      { "indexed": true, "internalType": "address", "name": "lender", "type": "address" }
    ],
    "name": "LoanCompleted",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "uint256", "name": "loanId", "type": "uint256" },
      { "indexed": true, "internalType": "uint256", "name": "requestId", "type": "uint256" },
      { "indexed": true, "internalType": "address", "name": "lender", "type": "address" },
      { "indexed": false, "internalType": "address", "name": "borrower", "type": "address" },
      { "indexed": false, "internalType": "uint256", "name": "principal", "type": "uint256" }
    ],
    "name": "LoanFunded",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "uint256", "name": "requestId", "type": "uint256" },
      { "indexed": true, "internalType": "address", "name": "borrower", "type": "address" },
      { "indexed": false, "internalType": "uint256", "name": "amount", "type": "uint256" },
      { "indexed": false, "internalType": "uint256", "name": "tenureMonths", "type": "uint256" }
    ],
    "name": "LoanRequested",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "uint256", "name": "loanId", "type": "uint256" },
      { "indexed": true, "internalType": "address", "name": "borrower", "type": "address" },
      { "indexed": false, "internalType": "uint256", "name": "amount", "type": "uint256" },
      { "indexed": false, "internalType": "uint256", "name": "newRemainingPrincipal", "type": "uint256" }
    ],
    "name": "LumpSumRepaid",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "address", "name": "previousOwner", "type": "address" },
      { "indexed": true, "internalType": "address", "name": "newOwner", "type": "address" }
    ],
    "name": "OwnershipTransferred",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "uint256", "name": "loanId", "type": "uint256" },
      { "indexed": true, "internalType": "address", "name": "borrower", "type": "address" },
      { "indexed": false, "internalType": "uint256", "name": "slashedAmount", "type": "uint256" }
    ],
    "name": "StakeSlashed",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "address", "name": "borrower", "type": "address" },
      { "indexed": false, "internalType": "uint8", "name": "oldTier", "type": "uint8" },
      { "indexed": false, "internalType": "uint8", "name": "newTier", "type": "uint8" }
    ],
    "name": "TierUpdated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      { "indexed": true, "internalType": "address", "name": "borrower", "type": "address" },
      { "indexed": false, "internalType": "uint256", "name": "newStreak", "type": "uint256" },
      { "indexed": false, "internalType": "uint8", "name": "streakLevel", "type": "uint8" }
    ],
    "name": "StreakUpdated",
    "type": "event"
  },
  {
    "inputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "name": "activeLoans",
    "outputs": [
      { "internalType": "address", "name": "borrower", "type": "address" },
      { "internalType": "address", "name": "lender", "type": "address" },
      { "internalType": "uint256", "name": "principal", "type": "uint256" },
      { "internalType": "uint256", "name": "remainingPrincipal", "type": "uint256" },
      { "internalType": "uint256", "name": "interestRateBps", "type": "uint256" },
      { "internalType": "uint256", "name": "tenureMonths", "type": "uint256" },
      { "internalType": "uint256", "name": "monthlyEMI", "type": "uint256" },
      { "internalType": "uint256", "name": "totalRepaid", "type": "uint256" },
      { "internalType": "uint256", "name": "nextDueDate", "type": "uint256" },
      { "internalType": "uint256", "name": "startDate", "type": "uint256" },
      { "internalType": "bool", "name": "isActive", "type": "bool" },
      { "internalType": "bool", "name": "isDefaulted", "type": "bool" },
      { "internalType": "uint256", "name": "installmentsPaid", "type": "uint256" },
      { "internalType": "uint256", "name": "installmentsMissed", "type": "uint256" },
      { "internalType": "uint256", "name": "stakeAmount", "type": "uint256" }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "", "type": "address" }],
    "name": "borrowerProfiles",
    "outputs": [
      { "internalType": "bool", "name": "isVerified", "type": "bool" },
      { "internalType": "uint8", "name": "creditTier", "type": "uint8" },
      { "internalType": "uint256", "name": "completedLoans", "type": "uint256" },
      { "internalType": "uint256", "name": "defaults", "type": "uint256" },
      { "internalType": "uint256", "name": "maxLoanCap", "type": "uint256" },
      { "internalType": "uint256", "name": "stakePercent", "type": "uint256" },
      { "internalType": "uint256", "name": "registeredAt", "type": "uint256" },
      { "internalType": "uint256", "name": "consecutiveOnTimePayments", "type": "uint256" }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "uint256", "name": "amount", "type": "uint256" },
      { "internalType": "uint256", "name": "tenureMonths", "type": "uint256" },
      { "internalType": "uint256", "name": "interestRateBps", "type": "uint256" },
      { "internalType": "string", "name": "purpose", "type": "string" }
    ],
    "name": "createLoanRequest",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "uint256", "name": "requestId", "type": "uint256" }],
    "name": "fundLoan",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "borrower", "type": "address" }],
    "name": "getBorrowerProfile",
    "outputs": [
      {
        "components": [
          { "internalType": "bool", "name": "isVerified", "type": "bool" },
          { "internalType": "uint8", "name": "creditTier", "type": "uint8" },
          { "internalType": "uint256", "name": "completedLoans", "type": "uint256" },
          { "internalType": "uint256", "name": "defaults", "type": "uint256" },
          { "internalType": "uint256", "name": "maxLoanCap", "type": "uint256" },
          { "internalType": "uint256", "name": "stakePercent", "type": "uint256" },
          { "internalType": "uint256", "name": "registeredAt", "type": "uint256" },
          { "internalType": "uint256", "name": "consecutiveOnTimePayments", "type": "uint256" }
        ],
        "internalType": "struct MicroLendCore.BorrowerProfile",
        "name": "",
        "type": "tuple"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "borrower", "type": "address" }],
    "name": "getCreditTier",
    "outputs": [{ "internalType": "uint8", "name": "", "type": "uint8" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "borrower", "type": "address" }],
    "name": "getConsecutiveOnTimePayments",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "borrower", "type": "address" }],
    "name": "getStreakLevel",
    "outputs": [{ "internalType": "uint8", "name": "", "type": "uint8" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "_sbt", "type": "address" }],
    "name": "setSBTContract",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "sbtContract",
    "outputs": [{ "internalType": "address", "name": "", "type": "address" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "requestCount",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "name": "loanRequests",
    "outputs": [
      { "internalType": "address", "name": "borrower", "type": "address" },
      { "internalType": "uint256", "name": "amount", "type": "uint256" },
      { "internalType": "uint256", "name": "tenureMonths", "type": "uint256" },
      { "internalType": "uint256", "name": "interestRateBps", "type": "uint256" },
      { "internalType": "string",  "name": "purpose", "type": "string" },
      { "internalType": "uint256", "name": "stakeAmount", "type": "uint256" },
      { "internalType": "bool",    "name": "isActive", "type": "bool" },
      { "internalType": "uint256", "name": "createdAt", "type": "uint256" }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "loanCount",
    "outputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "uint256", "name": "", "type": "uint256" }],
    "name": "loanRequests",
    "outputs": [
      { "internalType": "address", "name": "borrower", "type": "address" },
      { "internalType": "uint256", "name": "amount", "type": "uint256" },
      { "internalType": "uint256", "name": "tenureMonths", "type": "uint256" },
      { "internalType": "uint256", "name": "interestRateBps", "type": "uint256" },
      { "internalType": "string", "name": "purpose", "type": "string" },
      { "internalType": "uint256", "name": "stakeAmount", "type": "uint256" },
      { "internalType": "bool", "name": "isActive", "type": "bool" },
      { "internalType": "uint256", "name": "createdAt", "type": "uint256" }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "uint256", "name": "loanId", "type": "uint256" }],
    "name": "markDefault",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "owner",
    "outputs": [{ "internalType": "address", "name": "", "type": "address" }],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "wallet", "type": "address" },
      { "internalType": "bytes32", "name": "identityHash", "type": "bytes32" }
    ],
    "name": "registerBorrower",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "renounceOwnership",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "uint256", "name": "loanId", "type": "uint256" }],
    "name": "repayEMI",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "uint256", "name": "loanId", "type": "uint256" }],
    "name": "repayLumpSum",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [
      { "internalType": "address", "name": "wallet", "type": "address" },
      { "internalType": "uint256", "name": "maxLoanCap", "type": "uint256" },
      { "internalType": "uint256", "name": "stakePercent", "type": "uint256" }
    ],
    "name": "setBorrowerProfile",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [{ "internalType": "address", "name": "newOwner", "type": "address" }],
    "name": "transferOwnership",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  }
] as const

// ─── Display helpers ─────────────────────────────────────────────────────────

export function formatETH(wei: bigint, decimals = 6): string {
  return (Number(wei) / 1e18).toFixed(decimals)
}

export function parseETH(eth: string): bigint {
  const val = parseFloat(eth)
  if (isNaN(val)) return 0n
  return BigInt(Math.floor(val * 1e18))
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function bpsToPercent(bps: bigint | number): string {
  return (Number(bps) / 100).toFixed(2) + '%'
}

export function tierLabel(tier: number): string {
  const labels = ['New Borrower', 'Verified', 'Trusted', 'Established']
  return labels[tier] ?? 'Unknown'
}

export function tierColor(tier: number): string {
  const colors = [
    'bg-gray-100 text-gray-700',
    'bg-blue-100 text-blue-700',
    'bg-yellow-100 text-yellow-700',
    'bg-green-100 text-green-700',
  ]
  return colors[tier] ?? 'bg-gray-100 text-gray-700'
}

export function riskBandColor(band: string): string {
  switch (band) {
    case 'low': return 'text-green-600'
    case 'moderate': return 'text-yellow-600'
    case 'high': return 'text-red-600'
    default: return 'text-gray-600'
  }
}

const publicClient = createPublicClient({
  chain: sepolia,
  transport: http(process.env.NEXT_PUBLIC_SEPOLIA_RPC_URL || 'http://127.0.0.1:8545'),
})

const MARKETPLACE_READ_ABI = [
  {
    inputs: [],
    name: 'requestCount',
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    name: 'loanRequests',
    outputs: [
      { internalType: 'address', name: 'borrower', type: 'address' },
      { internalType: 'uint256', name: 'amount', type: 'uint256' },
      { internalType: 'uint256', name: 'tenureMonths', type: 'uint256' },
      { internalType: 'uint256', name: 'interestRateBps', type: 'uint256' },
      { internalType: 'string', name: 'purpose', type: 'string' },
      { internalType: 'uint256', name: 'stakeAmount', type: 'uint256' },
      { internalType: 'bool', name: 'isActive', type: 'bool' },
      { internalType: 'uint256', name: 'createdAt', type: 'uint256' },
    ],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'address', name: 'borrower', type: 'address' }],
    name: 'getBorrowerProfile',
    outputs: [
      {
        components: [
          { internalType: 'bool', name: 'isVerified', type: 'bool' },
          { internalType: 'uint8', name: 'creditTier', type: 'uint8' },
          { internalType: 'uint256', name: 'completedLoans', type: 'uint256' },
          { internalType: 'uint256', name: 'defaults', type: 'uint256' },
          { internalType: 'uint256', name: 'maxLoanCap', type: 'uint256' },
          { internalType: 'uint256', name: 'stakePercent', type: 'uint256' },
          { internalType: 'uint256', name: 'registeredAt', type: 'uint256' },
        ],
        internalType: 'struct MicroLendCore.BorrowerProfile',
        name: '',
        type: 'tuple',
      },
    ],
    stateMutability: 'view',
    type: 'function',
  },
] as const

type LoanRequestResult = readonly [
  Address,
  bigint,
  bigint,
  bigint,
  string,
  bigint,
  boolean,
  bigint,
]

type BorrowerProfileResult =
  | readonly [boolean, bigint, bigint, bigint, bigint, bigint, bigint]
  | {
      isVerified: boolean
      creditTier: number | bigint
      completedLoans: bigint
      defaults: bigint
      maxLoanCap: bigint
      stakePercent: number | bigint
      registeredAt: bigint
    }

export interface OnchainBorrowerProfile {
  isVerified: boolean
  creditTier: number
  completedLoans: number
  defaults: number
  maxLoanCapWei: bigint
  stakePercent: number
  registeredAt: number
  riskBand: 'low' | 'moderate' | 'high'
}

export interface OnchainLoanRequest {
  requestId: number
  borrowerAddress: Address
  amountWei: bigint
  tenureMonths: number
  interestRateBps: number
  purpose: string
  stakeAmountWei: bigint
  isActive: boolean
  createdAt: number
}

export interface OnchainMarketplaceLoan extends OnchainLoanRequest {
  borrowerProfile: OnchainBorrowerProfile
  suggestedInterestMin: number
  suggestedInterestMax: number
}

export function deriveRiskBand(stakePercent: number): 'low' | 'moderate' | 'high' {
  if (stakePercent <= 10) return 'low'
  if (stakePercent >= 60) return 'high'
  return 'moderate'
}

export function suggestedInterestRange(band: string): { min: number; max: number } {
  switch (band) {
    case 'low':
      return { min: 8, max: 10 }
    case 'high':
      return { min: 14, max: 18 }
    default:
      return { min: 10, max: 14 }
  }
}

function mapBorrowerProfile(result: BorrowerProfileResult): OnchainBorrowerProfile {
  const normalized = !("isVerified" in result)
    ? {
        isVerified: result[0],
        creditTier: result[1],
        completedLoans: result[2],
        defaults: result[3],
        maxLoanCapWei: result[4],
        stakePercent: result[5],
        registeredAt: result[6],
      }
    : {
        isVerified: result.isVerified,
        creditTier: result.creditTier,
        completedLoans: result.completedLoans,
        defaults: result.defaults,
        maxLoanCapWei: result.maxLoanCap,
        stakePercent: result.stakePercent,
        registeredAt: result.registeredAt,
      }

  return {
    isVerified: normalized.isVerified,
    creditTier: Number(normalized.creditTier),
    completedLoans: Number(normalized.completedLoans),
    defaults: Number(normalized.defaults),
    maxLoanCapWei: normalized.maxLoanCapWei,
    stakePercent: Number(normalized.stakePercent),
    registeredAt: Number(normalized.registeredAt),
    riskBand: deriveRiskBand(Number(normalized.stakePercent)),
  }
}

function mapLoanRequest(requestId: number, result: LoanRequestResult): OnchainLoanRequest {
  const [
    borrowerAddress,
    amountWei,
    tenureMonths,
    interestRateBps,
    purpose,
    stakeAmountWei,
    isActive,
    createdAt,
  ] = result

  return {
    requestId,
    borrowerAddress,
    amountWei,
    tenureMonths: Number(tenureMonths),
    interestRateBps: Number(interestRateBps),
    purpose,
    stakeAmountWei,
    isActive,
    createdAt: Number(createdAt),
  }
}

function emptyBorrowerProfile(): OnchainBorrowerProfile {
  return {
    isVerified: false,
    creditTier: 0,
    completedLoans: 0,
    defaults: 0,
    maxLoanCapWei: 0n,
    stakePercent: 0,
    registeredAt: 0,
    riskBand: 'moderate',
  }
}

export async function getOnchainBorrowerProfile(
  borrowerAddress: Address
): Promise<OnchainBorrowerProfile> {
  const result = await publicClient.readContract({
    address: MICROLEND_ADDRESS,
    abi: MARKETPLACE_READ_ABI,
    functionName: 'getBorrowerProfile',
    args: [borrowerAddress],
  })

  return mapBorrowerProfile(result as BorrowerProfileResult)
}

export async function getOnchainLoanRequest(
  requestId: number
): Promise<OnchainLoanRequest | null> {
  const result = await publicClient.readContract({
    address: MICROLEND_ADDRESS,
    abi: MARKETPLACE_READ_ABI,
    functionName: 'loanRequests',
    args: [BigInt(requestId)],
  })

  const loanRequest = mapLoanRequest(requestId, result as LoanRequestResult)

  if (!loanRequest.borrowerAddress || loanRequest.borrowerAddress === '0x0000000000000000000000000000000000000000') {
    return null
  }

  return loanRequest
}

export async function getOnchainMarketplace(): Promise<OnchainMarketplaceLoan[]> {
  const requestCount = Number(
    await publicClient.readContract({
      address: MICROLEND_ADDRESS,
      abi: MARKETPLACE_READ_ABI,
      functionName: 'requestCount',
    })
  )

  if (requestCount === 0) return []

  const requestIds = Array.from({ length: requestCount }, (_, index) => requestCount - index - 1)

  const requestResults = await publicClient.multicall({
    allowFailure: true,
    contracts: requestIds.map((requestId) => ({
      address: MICROLEND_ADDRESS,
      abi: MARKETPLACE_READ_ABI,
      functionName: 'loanRequests' as const,
      args: [BigInt(requestId)],
    })),
  })

  const activeRequests = requestResults.flatMap((result, index) => {
    if (result.status !== 'success') return []

    const loanRequest = mapLoanRequest(
      requestIds[index],
      result.result as LoanRequestResult
    )

    return loanRequest.isActive ? [loanRequest] : []
  })

  if (activeRequests.length === 0) return []

  const borrowerProfiles = await publicClient.multicall({
    allowFailure: true,
    contracts: activeRequests.map((request) => ({
      address: MICROLEND_ADDRESS,
      abi: MARKETPLACE_READ_ABI,
      functionName: 'getBorrowerProfile' as const,
      args: [request.borrowerAddress],
    })),
  })

  return activeRequests.map((request, index) => {
    const borrowerProfile = borrowerProfiles[index]?.status === 'success'
      ? mapBorrowerProfile(borrowerProfiles[index].result as BorrowerProfileResult)
      : emptyBorrowerProfile()

    const interestRange = suggestedInterestRange(borrowerProfile.riskBand)

    return {
      ...request,
      borrowerProfile,
      suggestedInterestMin: interestRange.min,
      suggestedInterestMax: interestRange.max,
    }
  })
}

export async function getSepoliaEthBalance(address: Address): Promise<bigint> {
  return publicClient.getBalance({ address })
}
