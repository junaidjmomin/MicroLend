'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Loader2, ExternalLink } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getMarketplace, getETHPrice } from '@/lib/api'
import { formatETH, formatINR, bpsToPercent } from '@/lib/contracts'
import { RiskBadge } from '@/components/ui/RiskBadge'
import { TierBadge } from '@/components/ui/TierBadge'

interface LoanRequest {
  id: string
  request_id: number
  borrower_address: string
  amount_wei: string
  tenure_months: number
  interest_rate_bps: number
  purpose: string
  stake_amount_wei: string
  risk_band: string
  credit_tier: number
  completed_loans: number
  defaults: number
  suggested_interest_min: number
  suggested_interest_max: number
  created_at: string
}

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

export default function LendMarketplacePage() {
  const [loans, setLoans] = useState<LoanRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [ethPriceINR, setEthPriceINR] = useState<number>(0)
  const [filter, setFilter] = useState<RiskFilter>('all')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      setError(null)
      try {
        const [marketRes, priceRes] = await Promise.all([
          getMarketplace(),
          getETHPrice(),
        ])
        setLoans(marketRes.data.loans ?? marketRes.data ?? [])
        setEthPriceINR(priceRes.data?.ethPriceINR ?? 0)
      } catch {
        setError('Failed to load marketplace. Please try again.')
      } finally {
        setLoading(false)
      }
    }
    fetchData()
  }, [])

  const filteredLoans = filter === 'all'
    ? loans
    : loans.filter(l => l.risk_band === filter)

  const totalVolumeWei = loans.reduce((acc, l) => acc + BigInt(l.amount_wei || '0'), 0n)
  const avgInterest = loans.length > 0
    ? loans.reduce((acc, l) => acc + l.interest_rate_bps, 0) / loans.length
    : 0

  const weiToINR = (wei: string) => {
    const eth = Number(BigInt(wei || '0')) / 1e18
    return formatINR(eth * ethPriceINR)
  }

  const calcMonthlyEMI = (amountWei: string, tenureMonths: number, rateBps: number) => {
    const principal = Number(BigInt(amountWei || '0')) / 1e18
    const monthlyRate = rateBps / 100 / 12 / 100
    if (monthlyRate === 0) return (principal / tenureMonths).toFixed(6)
    const emi = principal * monthlyRate * Math.pow(1 + monthlyRate, tenureMonths) /
      (Math.pow(1 + monthlyRate, tenureMonths) - 1)
    return emi.toFixed(6)
  }

  const rateWithinRange = (bps: number, min: number, max: number) => {
    const rate = bps / 100
    return rate >= min && rate <= max
  }

  return (
    <main className="min-h-screen bg-[#FAFAF5] py-12 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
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

        {/* Stats bar */}
        {!loading && !error && (
          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="card-retro p-4 text-center bg-[#00AECC]">
              <p className="font-sticker text-xs text-white/80 mb-1">TOTAL REQUESTS</p>
              <p className="font-display text-4xl text-white">{loans.length}</p>
            </div>
            <div className="card-retro p-4 text-center bg-[#F5C518]">
              <p className="font-sticker text-xs text-[#1A2340]/70 mb-1">TOTAL VOLUME</p>
              <p className="font-display text-4xl text-[#1A2340]">{formatETH(totalVolumeWei, 4)} ETH</p>
            </div>
            <div className="card-retro p-4 text-center bg-[#1A2340]">
              <p className="font-sticker text-xs text-white/60 mb-1">AVG INTEREST</p>
              <p className="font-display text-4xl text-white">{(avgInterest / 100).toFixed(1)}%</p>
            </div>
          </div>
        )}

        {/* Filters */}
        <div className="flex flex-wrap gap-2 mb-8">
          {(['all', 'low', 'moderate', 'high'] as RiskFilter[]).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                'px-4 py-2 rounded-full border-2 border-[#1A2340] font-sticker text-sm transition-colors',
                filter === f
                  ? 'bg-[#1A2340] text-white'
                  : 'bg-white text-[#1A2340] hover:bg-[#1A2340]/10'
              )}
            >
              {f === 'all' ? 'All Risks' : f.charAt(0).toUpperCase() + f.slice(1) + ' Risk'}
            </button>
          ))}
          <span className="ml-auto font-sticker text-sm text-[#1A2340]/60 self-center">
            {filteredLoans.length} request{filteredLoans.length !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Error state */}
        {error && (
          <div className="card-retro p-8 text-center bg-red-50 border-red-300">
            <p className="font-heading text-red-700">{error}</p>
          </div>
        )}

        {/* Loading skeletons */}
        {loading && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}
          </div>
        )}

        {/* Empty state */}
        {!loading && !error && filteredLoans.length === 0 && (
          <div className="card-retro p-12 text-center">
            <div className="text-6xl mb-4">🏜️</div>
            <h3 className="font-display text-3xl text-[#1A2340] mb-2">No Loan Requests</h3>
            <p className="font-heading text-[#1A2340]/60">
              {filter !== 'all'
                ? `No ${filter} risk loans available right now. Try a different filter.`
                : 'No loan requests yet. Check back soon!'}
            </p>
          </div>
        )}

        {/* Loan cards */}
        {!loading && !error && filteredLoans.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredLoans.map(loan => {
              const amountETH = formatETH(BigInt(loan.amount_wei || '0'), 4)
              const amountINR = weiToINR(loan.amount_wei)
              const stakeETH = formatETH(BigInt(loan.stake_amount_wei || '0'), 4)
              const interestPct = bpsToPercent(loan.interest_rate_bps)
              const monthlyEMI = calcMonthlyEMI(loan.amount_wei, loan.tenure_months, loan.interest_rate_bps)
              const withinRange = rateWithinRange(
                loan.interest_rate_bps,
                loan.suggested_interest_min,
                loan.suggested_interest_max
              )
              const borrowerRate = (loan.interest_rate_bps / 100).toFixed(1)

              return (
                <div key={loan.id ?? loan.request_id} className="card-retro p-6 flex flex-col">
                  {/* Top row: address + badges */}
                  <div className="flex items-start justify-between gap-2 mb-4">
                    <div>
                      <p className="font-sticker text-xs text-[#1A2340]/50 mb-1">BORROWER</p>
                      <p className="font-heading font-semibold text-[#1A2340]">
                        {truncateAddress(loan.borrower_address)}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1 items-end">
                      <TierBadge tier={loan.credit_tier ?? 0} />
                      <RiskBadge band={loan.risk_band ?? 'moderate'} />
                    </div>
                  </div>

                  {/* Loan amount */}
                  <div className="mb-3">
                    <span className="font-display text-4xl text-[#1A2340]">{amountETH} ETH</span>
                    <span className="font-heading text-[#1A2340]/60 ml-2 text-sm">(≈ {amountINR})</span>
                  </div>

                  {/* Details grid */}
                  <div className="grid grid-cols-2 gap-2 mb-3 text-sm">
                    <div className="bg-[#FAFAF5] rounded-lg p-2 border border-[#1A2340]/10">
                      <p className="font-sticker text-[10px] text-[#1A2340]/50">INTEREST</p>
                      <p className="font-heading font-bold text-[#1A2340]">{interestPct}</p>
                    </div>
                    <div className="bg-[#FAFAF5] rounded-lg p-2 border border-[#1A2340]/10">
                      <p className="font-sticker text-[10px] text-[#1A2340]/50">TENURE</p>
                      <p className="font-heading font-bold text-[#1A2340]">{loan.tenure_months} months</p>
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

                  {/* Purpose */}
                  {loan.purpose && (
                    <div className="border-l-4 border-[#00AECC] bg-[#00AECC]/10 rounded-r-lg p-3 mb-3">
                      <p className="font-heading text-[#1A2340] text-sm italic">"{loan.purpose}"</p>
                    </div>
                  )}

                  {/* Interest range vs requested */}
                  {loan.suggested_interest_min != null && loan.suggested_interest_max != null && (
                    <div className={cn(
                      'rounded-lg p-2 mb-4 text-xs font-heading border',
                      withinRange
                        ? 'bg-green-50 border-green-300 text-green-800'
                        : 'bg-yellow-50 border-yellow-300 text-yellow-800'
                    )}>
                      System suggests {loan.suggested_interest_min}–{loan.suggested_interest_max}%, borrower asks {borrowerRate}%
                      {withinRange ? ' ✓ Within range' : ' ⚠ Outside range'}
                    </div>
                  )}

                  {/* Actions */}
                  <div className="flex gap-2 mt-auto">
                    <Link
                      href={`/lend/${loan.request_id ?? loan.id}`}
                      className="btn-retro btn-retro-primary font-heading flex-1 text-center py-2 text-sm"
                    >
                      Fund This Loan
                    </Link>
                    <Link
                      href={`/borrower/${loan.borrower_address}`}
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
