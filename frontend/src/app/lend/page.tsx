'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ExternalLink, Loader2, Wallet } from 'lucide-react'
import { useAccount } from 'wagmi'
import { cn } from '@/lib/utils'
import { getETHPrice } from '@/lib/api'
import {
  bpsToPercent,
  formatETH,
  formatINR,
  getOnchainMarketplace,
  getSepoliaEthBalance,
  type OnchainMarketplaceLoan,
} from '@/lib/contracts'
import { RiskBadge } from '@/components/ui/RiskBadge'
import { TierBadge } from '@/components/ui/TierBadge'

type RiskFilter = 'all' | 'low' | 'moderate' | 'high'

function truncateAddress(addr: string) {
  return addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : ''
}

function SkeletonCard() {
  return (
    <div className="card-retro p-6 animate-pulse">
      <div className="flex items-center justify-between mb-4">
        <div className="h-5 bg-gray-200 rounded w-32" />
        <div className="h-6 bg-gray-200 rounded w-20" />
      </div>
      <div className="h-8 bg-gray-200 rounded w-40 mb-2" />
      <div className="h-4 bg-gray-200 rounded w-full mb-2" />
      <div className="h-4 bg-gray-200 rounded w-3/4 mb-4" />
      <div className="h-10 bg-gray-200 rounded w-full" />
    </div>
  )
}

function weiToINR(wei: bigint, ethPriceINR: number) {
  return formatINR((Number(wei) / 1e18) * ethPriceINR)
}

function calcMonthlyEMI(amountWei: bigint, tenureMonths: number, rateBps: number) {
  const principal = Number(amountWei) / 1e18
  const monthlyRate = rateBps / 100 / 12 / 100

  if (monthlyRate === 0) return (principal / tenureMonths).toFixed(6)

  const emi = principal * monthlyRate * Math.pow(1 + monthlyRate, tenureMonths) /
    (Math.pow(1 + monthlyRate, tenureMonths) - 1)

  return emi.toFixed(6)
}

function rateWithinRange(bps: number, min: number, max: number) {
  const rate = bps / 100
  return rate >= min && rate <= max
}

export default function LendMarketplacePage() {
  const { address, isConnected } = useAccount()

  const [loans, setLoans] = useState<OnchainMarketplaceLoan[]>([])
  const [loading, setLoading] = useState(true)
  const [balanceLoading, setBalanceLoading] = useState(false)
  const [ethPriceINR, setEthPriceINR] = useState<number>(0)
  const [walletBalanceWei, setWalletBalanceWei] = useState<bigint | null>(null)
  const [filter, setFilter] = useState<RiskFilter>('all')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      setError(null)
      setBalanceLoading(Boolean(address))

      try {
        const [marketplaceResult, priceResult, balanceResult] = await Promise.allSettled([
          getOnchainMarketplace(),
          getETHPrice(),
          address ? getSepoliaEthBalance(address) : Promise.resolve(null),
        ])

        if (marketplaceResult.status === 'fulfilled') {
          setLoans(marketplaceResult.value)
        } else {
          console.error('Marketplace fetch failed:', marketplaceResult.reason)
          setLoans([])
          setError('Failed to load marketplace. Please try again.')
        }

        if (priceResult.status === 'fulfilled') {
          setEthPriceINR(priceResult.value.data?.ethPriceINR ?? 0)
        } else {
          console.error('ETH price fetch failed:', priceResult.reason)
          setEthPriceINR(0)
        }

        if (balanceResult.status === 'fulfilled') {
          setWalletBalanceWei(balanceResult.value)
        } else {
          console.error('Sepolia balance fetch failed:', balanceResult.reason)
          setWalletBalanceWei(null)
        }
      } catch (err) {
        console.error('Unexpected lend marketplace error:', err)
        setLoans([])
        setWalletBalanceWei(null)
        setEthPriceINR(0)
        setError('Failed to load marketplace. Please try again.')
      } finally {
        setLoading(false)
        setBalanceLoading(false)
      }
    }

    fetchData()
  }, [address])

  const filteredLoans = filter === 'all'
    ? loans
    : loans.filter((loan) => loan.borrowerProfile.riskBand === filter)

  const totalVolumeWei = loans.reduce((acc, loan) => acc + loan.amountWei, 0n)
  const avgInterest = loans.length > 0
    ? loans.reduce((acc, loan) => acc + loan.interestRateBps, 0) / loans.length
    : 0

  const walletBalanceETH = walletBalanceWei != null
    ? Number(walletBalanceWei) / 1e18
    : null
  const walletBalanceINR = walletBalanceETH != null
    ? walletBalanceETH * ethPriceINR
    : null

  return (
    <main className="min-h-screen bg-[#FAFAF5] py-12 px-4">
      <div className="max-w-5xl mx-auto">
        <div className="mb-10 text-center">
          <div className="sticker inline-block bg-[#F0714A] text-white font-sticker text-sm px-3 py-1 rotate-[-1deg] mb-3">
            EARN YIELD
          </div>
          <h1 className="font-display text-6xl text-[#1A2340] text-stroke mb-2">
            LENDER MARKETPLACE
          </h1>
          <p className="font-heading text-[#1A2340]/60 text-lg">
            Fund verified borrowers. Earn interest. Build the future.
          </p>
        </div>

        {!loading && !error && (
          <div
            className={cn(
              'grid gap-4 mb-8',
              isConnected ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'
            )}
          >
            {isConnected && (
              <div className="card-retro p-4 text-center bg-[#00AECC]">
                <div className="flex items-center justify-center gap-2 mb-1">
                  <Wallet size={14} className="text-white/80" />
                  <p className="font-sticker text-xs text-white/80">SEPOLIA BALANCE</p>
                </div>
                {balanceLoading ? (
                  <div className="flex items-center justify-center py-2">
                    <Loader2 className="h-6 w-6 animate-spin text-white" />
                  </div>
                ) : walletBalanceWei == null ? (
                  <>
                    <p className="font-display text-4xl text-white">--</p>
                    <p className="font-heading text-white/80 text-sm">Unable to fetch</p>
                  </>
                ) : (
                  <>
                    <p className="font-display text-4xl text-white">
                      {formatETH(walletBalanceWei, 4)} ETH
                    </p>
                    {walletBalanceINR != null && ethPriceINR > 0 && (
                      <p className="font-heading text-white/80 text-sm">
                        {formatINR(walletBalanceINR)}
                      </p>
                    )}
                  </>
                )}
              </div>
            )}

            <div className="card-retro p-4 text-center bg-[#F0714A]">
              <p className="font-sticker text-xs text-white/80 mb-1">TOTAL REQUESTS</p>
              <p className="font-display text-4xl text-white">{loans.length}</p>
            </div>

            <div className="card-retro p-4 text-center bg-[#F5C518]">
              <p className="font-sticker text-xs text-[#1A2340]/70 mb-1">TOTAL VOLUME</p>
              <p className="font-display text-4xl text-[#1A2340]">
                {formatETH(totalVolumeWei, 4)} ETH
              </p>
            </div>

            <div className="card-retro p-4 text-center bg-[#1A2340]">
              <p className="font-sticker text-xs text-white/60 mb-1">AVG INTEREST</p>
              <p className="font-display text-4xl text-white">
                {(avgInterest / 100).toFixed(1)}%
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2 mb-8">
          {(['all', 'low', 'moderate', 'high'] as RiskFilter[]).map((risk) => (
            <button
              key={risk}
              onClick={() => setFilter(risk)}
              className={cn(
                'px-4 py-2 rounded-full border-2 border-[#1A2340] font-sticker text-sm transition-colors',
                filter === risk
                  ? 'bg-[#1A2340] text-white'
                  : 'bg-white text-[#1A2340] hover:bg-[#1A2340]/10'
              )}
            >
              {risk === 'all' ? 'All Risks' : `${risk.charAt(0).toUpperCase()}${risk.slice(1)} Risk`}
            </button>
          ))}
          <span className="ml-auto font-sticker text-sm text-[#1A2340]/60 self-center">
            {filteredLoans.length} request{filteredLoans.length !== 1 ? 's' : ''}
          </span>
        </div>

        {error && (
          <div className="card-retro p-8 text-center bg-red-50 border-red-300">
            <p className="font-heading text-red-700">{error}</p>
          </div>
        )}

        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[...Array(4)].map((_, index) => <SkeletonCard key={index} />)}
          </div>
        )}

        {!loading && !error && filteredLoans.length === 0 && (
          <div className="card-retro p-12 text-center">
            <div className="text-6xl mb-4">🏜️</div>
            <h3 className="font-display text-3xl text-[#1A2340] mb-2">No Loan Requests</h3>
            <p className="font-heading text-[#1A2340]/60">
              {filter !== 'all'
                ? `No ${filter} risk loans are available right now.`
                : 'No loan requests are live on Sepolia yet. Connect a borrower and create one to see volume here.'}
            </p>
          </div>
        )}

        {!loading && !error && filteredLoans.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredLoans.map((loan) => {
              const amountETH = formatETH(loan.amountWei, 4)
              const amountINR = weiToINR(loan.amountWei, ethPriceINR)
              const stakeETH = formatETH(loan.stakeAmountWei, 4)
              const interestPct = bpsToPercent(loan.interestRateBps)
              const monthlyEMI = calcMonthlyEMI(loan.amountWei, loan.tenureMonths, loan.interestRateBps)
              const withinRange = rateWithinRange(
                loan.interestRateBps,
                loan.suggestedInterestMin,
                loan.suggestedInterestMax
              )
              const borrowerRate = (loan.interestRateBps / 100).toFixed(1)

              return (
                <div key={loan.requestId} className="card-retro p-6 flex flex-col">
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div>
                      <p className="font-sticker text-xs text-[#1A2340]/50 mb-1">BORROWER</p>
                      <p className="font-heading font-semibold text-[#1A2340]">
                        {truncateAddress(loan.borrowerAddress)}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1 items-end">
                      <TierBadge tier={loan.borrowerProfile.creditTier} />
                      <RiskBadge band={loan.borrowerProfile.riskBand} />
                    </div>
                  </div>

                  <div className="mb-3">
                    <span className="font-display text-4xl text-[#1A2340]">{amountETH} ETH</span>
                    <span className="font-heading text-[#1A2340]/60 ml-2 text-sm">
                      (≈ {amountINR})
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mb-3 text-sm">
                    <div className="bg-[#FAFAF5] rounded-lg p-2 border border-[#1A2340]/10">
                      <p className="font-sticker text-[10px] text-[#1A2340]/50">INTEREST</p>
                      <p className="font-heading font-bold text-[#1A2340]">{interestPct}</p>
                    </div>
                    <div className="bg-[#FAFAF5] rounded-lg p-2 border border-[#1A2340]/10">
                      <p className="font-sticker text-[10px] text-[#1A2340]/50">TENURE</p>
                      <p className="font-heading font-bold text-[#1A2340]">{loan.tenureMonths} months</p>
                    </div>
                    <div className="bg-[#FAFAF5] rounded-lg p-2 border border-[#1A2340]/10">
                      <p className="font-sticker text-[10px] text-[#1A2340]/50">MONTHLY EMI</p>
                      <p className="font-heading font-bold text-[#1A2340]">{monthlyEMI} ETH</p>
                    </div>
                    <div className="bg-[#FAFAF5] rounded-lg p-2 border border-[#1A2340]/10">
                      <p className="font-sticker text-[10px] text-[#1A2340]/50">STAKE LOCKED</p>
                      <p className="font-heading font-bold text-[#7AC943]">{stakeETH} ETH</p>
                    </div>
                  </div>

                  {loan.purpose.trim() && (
                    <div className="border-l-4 border-[#00AECC] bg-[#00AECC]/10 rounded-r-lg p-3 mb-3">
                      <p className="font-heading text-[#1A2340] text-sm italic">
                        &quot;{loan.purpose}&quot;
                      </p>
                    </div>
                  )}

                  <div
                    className={cn(
                      'rounded-lg p-2 mb-4 text-xs font-heading border',
                      withinRange
                        ? 'bg-green-50 border-green-300 text-green-800'
                        : 'bg-yellow-50 border-yellow-300 text-yellow-800'
                    )}
                  >
                    System suggests {loan.suggestedInterestMin}-{loan.suggestedInterestMax}%, borrower asks {borrowerRate}%.
                    {withinRange ? ' Within range.' : ' Outside range.'}
                  </div>

                  <div className="flex gap-2 mt-auto">
                    <Link
                      href={`/lend/${loan.requestId}`}
                      className="btn-retro btn-retro-primary font-heading flex-1 text-center py-2 text-sm"
                    >
                      Fund This Loan
                    </Link>
                    <Link
                      href={`https://sepolia.etherscan.io/address/${loan.borrowerAddress}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-retro btn-retro-secondary font-heading px-4 py-2 text-sm flex items-center gap-1"
                    >
                      Profile <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </main>
  )
}
