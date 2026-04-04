export const MICROLEND_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS || '0x...'

// ABI will be populated after contract compilation
export const MICROLEND_ABI = [] as const

// Helper to format wei to ETH display
export function formatETH(wei: bigint): string {
  return (Number(wei) / 1e18).toFixed(6)
}

// Helper to parse ETH to wei
export function parseETH(eth: string): bigint {
  return BigInt(Math.floor(parseFloat(eth) * 1e18))
}
