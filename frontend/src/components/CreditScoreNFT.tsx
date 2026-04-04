'use client'

import { useReadContract } from 'wagmi'
import { useMemo } from 'react'
import { Award, ExternalLink, Loader2 } from 'lucide-react'

const SBT_ADDRESS = (process.env.NEXT_PUBLIC_SBT_ADDRESS || '0x0000000000000000000000000000000000000000') as `0x${string}`

const SBT_ABI = [
  {
    inputs: [{ internalType: 'address', name: '', type: 'address' }],
    name: 'hasSBT',
    outputs: [{ internalType: 'bool', name: '', type: 'bool' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'address', name: '', type: 'address' }],
    name: 'borrowerTokenId',
    outputs: [{ internalType: 'uint256', name: '', type: 'uint256' }],
    stateMutability: 'view',
    type: 'function',
  },
  {
    inputs: [{ internalType: 'uint256', name: 'tokenId', type: 'uint256' }],
    name: 'tokenURI',
    outputs: [{ internalType: 'string', name: '', type: 'string' }],
    stateMutability: 'view',
    type: 'function',
  },
] as const

interface NFTMetadata {
  name: string
  description: string
  image: string
  attributes: { trait_type: string; value: number }[]
}

export function CreditScoreNFT({ address }: { address: string }) {
  const { data: hasToken, isLoading: checkLoading } = useReadContract({
    address: SBT_ADDRESS,
    abi: SBT_ABI,
    functionName: 'hasSBT',
    args: [address as `0x${string}`],
    query: { enabled: SBT_ADDRESS !== '0x0000000000000000000000000000000000000000', refetchOnMount: 'always' },
  })

  const { data: tokenId } = useReadContract({
    address: SBT_ADDRESS,
    abi: SBT_ABI,
    functionName: 'borrowerTokenId',
    args: [address as `0x${string}`],
    query: { enabled: !!hasToken, refetchOnMount: 'always' },
  })

  const { data: tokenURI, isLoading: uriLoading } = useReadContract({
    address: SBT_ADDRESS,
    abi: SBT_ABI,
    functionName: 'tokenURI',
    args: tokenId != null ? [tokenId] : undefined,
    query: { enabled: !!hasToken && tokenId != null, refetchOnMount: 'always' },
  })

  const metadata = useMemo<NFTMetadata | null>(() => {
    if (!tokenURI || typeof tokenURI !== 'string') return null
    try {
      const jsonBase64 = tokenURI.replace('data:application/json;base64,', '')
      const json = atob(jsonBase64)
      return JSON.parse(json)
    } catch {
      return null
    }
  }, [tokenURI])

  // Don't render if SBT contract not configured
  if (SBT_ADDRESS === '0x0000000000000000000000000000000000000000') return null

  if (checkLoading || uriLoading) {
    return (
      <div className="card-retro p-6 mb-8 flex items-center justify-center">
        <Loader2 size={24} className="animate-spin" style={{ color: '#00AECC' }} />
      </div>
    )
  }

  // No SBT minted yet
  if (!hasToken) {
    return (
      <div
        className="card-retro p-6 mb-8"
        style={{ backgroundColor: '#F8FAFC', borderStyle: 'dashed', borderColor: '#CBD5E1' }}
      >
        <div className="flex items-center gap-3 mb-2">
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center"
            style={{ backgroundColor: '#E2E8F0', border: '2px solid #CBD5E1' }}
          >
            <Award size={20} style={{ color: '#94A3B8' }} />
          </div>
          <div>
            <h3 className="font-heading text-lg" style={{ color: '#64748B' }}>
              CREDIT SCORE NFT
            </h3>
            <p className="font-body text-xs" style={{ color: '#94A3B8' }}>
              Soulbound Token — Non-transferable
            </p>
          </div>
        </div>
        <p className="font-body text-sm" style={{ color: '#64748B' }}>
          Complete your first loan to earn a soulbound Credit Score NFT.
          It proves your creditworthiness on-chain without revealing your identity.
        </p>
      </div>
    )
  }

  // Show the NFT
  return (
    <div className="card-retro p-6 mb-8 overflow-hidden">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center"
            style={{
              backgroundColor: '#00AECC20',
              border: '2px solid #00AECC',
              boxShadow: '0 0 12px #00AECC40',
            }}
          >
            <Award size={20} style={{ color: '#00AECC' }} />
          </div>
          <div>
            <h3 className="font-heading text-lg" style={{ color: '#1A2340' }}>
              CREDIT SCORE NFT
            </h3>
            <p className="font-body text-xs" style={{ color: '#5a6178' }}>
              Soulbound — Token #{tokenId?.toString()}
            </p>
          </div>
        </div>
        <a
          href={`https://testnets.opensea.io/assets/sepolia/${SBT_ADDRESS}/${tokenId?.toString()}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-body text-xs hover:underline"
          style={{ color: '#00AECC' }}
        >
          View on OpenSea <ExternalLink size={10} />
        </a>
      </div>

      <div className="flex flex-col md:flex-row gap-6 items-center">
        {/* SVG Preview */}
        {metadata?.image && (
          <div
            className="w-full md:w-[220px] flex-shrink-0 rounded-xl overflow-hidden"
            style={{
              border: '3px solid #1A2340',
              boxShadow: '6px 6px 0 #1A2340',
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={metadata.image}
              alt="Credit Score NFT"
              className="w-full h-auto"
            />
          </div>
        )}

        {/* Attributes */}
        {metadata?.attributes && (
          <div className="flex-1 w-full">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {metadata.attributes.map((attr) => (
                <div
                  key={attr.trait_type}
                  className="rounded-xl p-3 text-center"
                  style={{ backgroundColor: '#F0F9FF', border: '2px solid #00AECC20' }}
                >
                  <div className="font-sticker text-[10px] mb-1" style={{ color: '#5a6178' }}>
                    {attr.trait_type.toUpperCase()}
                  </div>
                  <div className="font-heading text-2xl" style={{ color: '#1A2340' }}>
                    {attr.value}
                  </div>
                </div>
              ))}
            </div>
            <p className="font-body text-xs mt-3" style={{ color: '#5a6178' }}>
              This soulbound token is non-transferable and serves as on-chain proof of your creditworthiness across DeFi protocols.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
