'use client'

import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import {
  ExternalLink, Loader2, Wallet, LayoutDashboard, History,
  TrendingUp, CheckCircle2, Clock, Coins, AlertOctagon,
} from 'lucide-react'
import { useAccount, useReadContract, useReadContracts } from 'wagmi'
import { cn } from '@/lib/utils'
import { getETHPrice } from '@/lib/api'
import {
  bpsToPercent,
  formatETH,
  formatINR,
  getOnchainMarketplace,
  getSepoliaEthBalance,
  MICROLEND_ABI,
  MICROLEND_ADDRESS,
  type OnchainMarketplaceLoan,
} from '@/lib/contracts'
import { RiskBadge } from '@/components/ui/RiskBadge'
import { TierBadge } from '@/components/ui/TierBadge'

type RiskFilter = 'all' | 'low' | 'moderate' | 'high'
type Tab = 'marketplace' | 'active' | 'history'

interface ActiveLoan {
  loanId: number
  borrower: string
  lender: string
  principal: bigint
  remainingPrincipal: bigint
  interestRateBps: number
  tenureMonths: number
  monthlyEMI: bigint
  totalRepaid: bigint
  nextDueDate: number
  startDate: number
  isActive: boolean
  isDefaulted: boolean
  installmentsPaid: number
  installmentsMissed: number
  stakeAmount: bigint
}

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

function calculateScheduledRepaymentETH(principalETH: number, tenureMonths: number, rateBps: number) {
  if (principalETH <= 0 || tenureMonths <= 0) return 0

  let remainingPrincipal = principalETH
  let totalRepayment = 0

  for (let remainingMonths = tenureMonths; remainingMonths > 0; remainingMonths -= 1) {
    const principalPortion = remainingPrincipal / remainingMonths
    const interestPortion = (remainingPrincipal * rateBps) / 10000 / 12
    const emi = principalPortion + interestPortion

    totalRepayment += emi
    remainingPrincipal = Math.max(0, remainingPrincipal - principalPortion)
  }

  return totalRepayment
}

// ─── Lender Loan Card ────────────────────────────────────────────────────────

function LoanStatusBadge({ loan }: { loan: ActiveLoan }) {
  if (loan.isDefaulted) return <span className="sticker text-xs" style={{ backgroundColor: '#F0714A', color: 'white' }}>Defaulted</span>
  if (!loan.isActive) return <span className="sticker text-xs" style={{ backgroundColor: '#7AC943', color: 'white' }}>Completed</span>
  return <span className="sticker text-xs" style={{ backgroundColor: '#00AECC', color: 'white' }}>Active</span>
}

function LenderLoanCard({ loan, ethPrice }: { loan: ActiveLoan; ethPrice: number }) {
  const [currentTimestamp] = useState(() => Math.floor(Date.now() / 1000))

  const principalETH = Number(loan.principal) / 1e18
  const remainingETH = Number(loan.remainingPrincipal) / 1e18
  const repaidETH = Number(loan.totalRepaid) / 1e18
  const stakeETH = Number(loan.stakeAmount) / 1e18
  const scheduledRepaymentETH = calculateScheduledRepaymentETH(
    principalETH,
    loan.tenureMonths,
    loan.interestRateBps,
  )
  const progressTargetETH = scheduledRepaymentETH > 0 ? scheduledRepaymentETH : principalETH
  const repaidTowardsTargetETH = loan.isActive
    ? Math.min(progressTargetETH, repaidETH)
    : loan.isDefaulted
      ? Math.min(progressTargetETH, repaidETH)
      : progressTargetETH
  const rawPct = progressTargetETH > 0
    ? (repaidTowardsTargetETH / progressTargetETH) * 100
    : 0
  const progressPct = rawPct >= 99.5 ? 100 : Math.floor(rawPct)
  const totalInterest = Math.max(0, scheduledRepaymentETH - principalETH)

  const nextDueDateStr = loan.nextDueDate && loan.isActive
    ? new Date(loan.nextDueDate * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—'

  const startDateStr = loan.startDate
    ? new Date(loan.startDate * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—'

  const daysLeft = loan.nextDueDate && loan.isActive
    ? Math.floor((loan.nextDueDate - currentTimestamp) / 86400)
    : null

  return (
    <div
      className="card-retro p-6"
      style={{
        borderColor: loan.isDefaulted ? '#F0714A' : !loan.isActive ? '#7AC943' : '#1A2340',
        borderWidth: (!loan.isActive || loan.isDefaulted) ? 3 : 2,
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-heading text-xl" style={{ color: '#1A2340' }}>Loan #{loan.loanId}</span>
            <LoanStatusBadge loan={loan} />
          </div>
          <p className="font-body text-xs" style={{ color: '#5a6178' }}>Borrower: {truncateAddress(loan.borrower)}</p>
          <p className="font-body text-xs" style={{ color: '#5a6178' }}>Started: {startDateStr}</p>
        </div>
        <div className="text-right">
          <div className="font-heading text-2xl" style={{ color: '#F0714A' }}>{principalETH.toFixed(4)} ETH</div>
          {ethPrice > 0 && (
            <div className="font-body text-xs" style={{ color: '#5a6178' }}>≈ {formatINR(principalETH * ethPrice)}</div>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <div>
          <div className="font-sticker text-xs" style={{ color: '#5a6178' }}>INTEREST</div>
          <div className="font-heading text-base" style={{ color: '#1A2340' }}>{bpsToPercent(loan.interestRateBps)}</div>
        </div>
        <div>
          <div className="font-sticker text-xs" style={{ color: '#5a6178' }}>TENURE</div>
          <div className="font-heading text-base" style={{ color: '#1A2340' }}>{loan.tenureMonths}m</div>
        </div>
        <div>
          <div className="font-sticker text-xs" style={{ color: '#5a6178' }}>REPAID SO FAR</div>
          <div className="font-heading text-base" style={{ color: '#7AC943' }}>{repaidETH.toFixed(5)} ETH</div>
          {ethPrice > 0 && (
            <div className="font-body text-xs" style={{ color: '#5a6178' }}>≈ {formatINR(repaidETH * ethPrice)}</div>
          )}
        </div>
        <div>
          <div className="font-sticker text-xs" style={{ color: '#5a6178' }}>REMAINING</div>
          <div className="font-heading text-base" style={{ color: loan.isActive ? '#F0714A' : '#7AC943' }}>
            {remainingETH.toFixed(5)} ETH
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mb-4">
        <div className="flex justify-between items-center mb-1">
          <span className="font-sticker text-xs" style={{ color: '#5a6178' }}>REPAYMENT PROGRESS</span>
          <span className="font-body text-xs" style={{ color: '#1A2340' }}>
            {repaidTowardsTargetETH.toFixed(5)}/{progressTargetETH.toFixed(5)} ETH received
          </span>
        </div>
        <div className="w-full h-4 rounded-full overflow-hidden" style={{ backgroundColor: '#e5e7eb', border: '2px solid #1A2340' }}>
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{
              width: `${progressPct}%`,
              backgroundColor: loan.isDefaulted ? '#F0714A' : loan.isActive ? '#00AECC' : '#7AC943',
            }}
          />
        </div>
      <div className="flex justify-between mt-1">
          <span className="font-body text-xs" style={{ color: '#5a6178' }}>0%</span>
          <span className="font-body text-xs font-medium" style={{ color: '#1A2340' }}>{progressPct}%</span>
          <span className="font-body text-xs" style={{ color: '#5a6178' }}>100%</span>
        </div>
      </div>

      {/* Footer info */}
      <div className="flex flex-wrap gap-4 text-sm">
        {loan.isActive && (
          <div className="flex items-center gap-1.5">
            <Clock size={14} style={{ color: '#5a6178' }} />
            <span className="font-body" style={{ color: '#5a6178' }}>
              Next due: <strong style={{ color: '#1A2340' }}>{nextDueDateStr}</strong>
            </span>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <Coins size={14} style={{ color: '#5a6178' }} />
          <span className="font-body" style={{ color: '#5a6178' }}>
            Stake: <strong style={{ color: '#1A2340' }}>{stakeETH.toFixed(5)} ETH</strong>
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <TrendingUp size={14} color="#7AC943" />
          <span className="font-body" style={{ color: '#5a6178' }}>
            Total yield: <strong style={{ color: '#7AC943' }}>+{totalInterest.toFixed(5)} ETH</strong>
          </span>
        </div>
      </div>

      {/* Alerts */}
      {daysLeft !== null && daysLeft >= 0 && daysLeft <= 3 && (
        <div className="flex items-center gap-2 rounded-lg px-3 py-2 mt-3" style={{ backgroundColor: '#FEF9C3', border: '1px solid #F5C518' }}>
          <AlertOctagon size={14} style={{ color: '#92400E' }} />
          <p className="font-body text-xs" style={{ color: '#92400E' }}>
            {daysLeft === 0 ? 'EMI due today!' : `EMI due in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`}
          </p>
        </div>
      )}
      {loan.installmentsMissed > 0 && (
        <div className="flex items-center gap-2 rounded-lg px-3 py-2 mt-3" style={{ backgroundColor: '#FEF2F2', border: '1px solid #F0714A' }}>
          <AlertOctagon size={14} color="#F0714A" />
          <p className="font-body text-xs" style={{ color: '#F0714A' }}>
            {loan.installmentsMissed} missed payment{loan.installmentsMissed > 1 ? 's' : ''}
          </p>
        </div>
      )}
      {!loan.isActive && !loan.isDefaulted && (
        <div className="flex items-center gap-2 rounded-lg px-3 py-2 mt-3" style={{ backgroundColor: '#f0fff4', border: '1px solid #7AC943' }}>
          <CheckCircle2 size={14} color="#7AC943" />
          <p className="font-body text-xs" style={{ color: '#15803D' }}>
            Fully repaid — you earned +{totalInterest.toFixed(5)} ETH in interest.
          </p>
        </div>
      )}

      <div className="mt-3">
        <a
          href={`https://sepolia.etherscan.io/address/${loan.borrower}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-body text-xs hover:underline"
          style={{ color: '#00AECC' }}
        >
          View borrower on Etherscan <ExternalLink size={10} />
        </a>
      </div>
    </div>
  )
}

// ─── My Loans Section (reads from chain) ─────────────────────────────────────

function MyLoansSection({ address, ethPrice, tab }: { address: string; ethPrice: number; tab: 'active' | 'history' }) {
  const { data: loanCountRaw, isLoading: countLoading } = useReadContract({
    address: MICROLEND_ADDRESS,
    abi: MICROLEND_ABI,
    functionName: 'loanCount',
    query: { refetchOnMount: 'always' },
  })

  const loanCount = loanCountRaw ? Number(loanCountRaw) : 0

  const { data: loansRaw, isLoading: loansLoading } = useReadContracts({
    contracts: Array.from({ length: loanCount }, (_, i) => ({
      address: MICROLEND_ADDRESS,
      abi: MICROLEND_ABI,
      functionName: 'activeLoans' as const,
      args: [BigInt(i)] as const,
    })),
    query: { enabled: loanCount > 0, refetchOnMount: 'always' },
  })

  const isLoading = countLoading || loansLoading

  const allMyLoans: ActiveLoan[] = useMemo(() => (loansRaw ?? []).flatMap((result, i) => {
    if (result.status !== 'success') return []
    const r = result.result as readonly [
      string, string, bigint, bigint, bigint, bigint, bigint,
      bigint, bigint, bigint, boolean, boolean, bigint, bigint, bigint
    ]
    const [borrower, lender, principal, remainingPrincipal, interestRateBps, tenureMonths,
      monthlyEMI, totalRepaid, nextDueDate, startDate, isActive, isDefaulted,
      installmentsPaid, installmentsMissed, stakeAmount] = r

    if (lender.toLowerCase() !== address.toLowerCase()) return []
    if (lender === '0x0000000000000000000000000000000000000000') return []

    return [{
      loanId: i,
      borrower, lender, principal, remainingPrincipal,
      interestRateBps: Number(interestRateBps),
      tenureMonths: Number(tenureMonths),
      monthlyEMI, totalRepaid,
      nextDueDate: Number(nextDueDate),
      startDate: Number(startDate),
      isActive, isDefaulted,
      installmentsPaid: Number(installmentsPaid),
      installmentsMissed: Number(installmentsMissed),
      stakeAmount,
    }]
  }), [loansRaw, address])

  const shown = tab === 'active'
    ? allMyLoans.filter((l) => l.isActive)
    : allMyLoans.filter((l) => !l.isActive)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 size={36} className="animate-spin" style={{ color: '#F0714A' }} />
      </div>
    )
  }

  if (shown.length === 0) {
    const isEmpty = allMyLoans.length === 0
    return (
      <div className="card-retro p-12 text-center">
        <div
          className="w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4"
          style={{ backgroundColor: '#F5C518', border: '3px solid #1A2340', boxShadow: '4px 4px 0 #1A2340' }}
        >
          {tab === 'history' ? <History size={24} color="#1A2340" /> : <TrendingUp size={24} color="#1A2340" />}
        </div>
        <h3 className="font-heading text-2xl mb-2" style={{ color: '#1A2340' }}>
          {tab === 'active'
            ? isEmpty ? 'NO LOANS YET' : 'ALL LOANS SETTLED'
            : 'NO HISTORY YET'}
        </h3>
        <p className="font-body text-sm mb-6" style={{ color: '#5a6178' }}>
          {tab === 'active'
            ? isEmpty
              ? "You haven't funded any loans. Browse the Marketplace tab."
              : 'All your loans are fully repaid. Check the History tab.'
            : 'Completed and defaulted loans will appear here once resolved.'}
        </p>
        {isEmpty && (
          <button
            onClick={() => {/* handled by tab state in parent */}}
            className="btn-retro btn-retro-primary text-sm px-8 py-2"
          >
            Go to Marketplace
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {shown.map((loan) => (
        <LenderLoanCard key={loan.loanId} loan={loan} ethPrice={ethPrice} />
      ))}
    </div>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function LendPage() {
  const { address, isConnected } = useAccount()
  const [mounted, setMounted] = useState(false)

  const [loans, setLoans] = useState<OnchainMarketplaceLoan[]>([])
  const [loading, setLoading] = useState(true)
  const [balanceLoading, setBalanceLoading] = useState(false)
  const [ethPriceINR, setEthPriceINR] = useState<number>(0)
  const [walletBalanceWei, setWalletBalanceWei] = useState<bigint | null>(null)
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('all')
  const [error, setError] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('marketplace')

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (!mounted) return
    const fetchData = async () => {
      setLoading(true)
      setError(null)
      setBalanceLoading(Boolean(address))

      const [marketplaceResult, priceResult, balanceResult] = await Promise.allSettled([
        getOnchainMarketplace(),
        getETHPrice(),
        address ? getSepoliaEthBalance(address) : Promise.resolve(null),
      ])

      if (marketplaceResult.status === 'fulfilled') setLoans(marketplaceResult.value)
      else { setLoans([]); setError('Failed to load marketplace. Please try again.') }

      if (priceResult.status === 'fulfilled') setEthPriceINR(priceResult.value.data?.ethPriceINR ?? 0)
      if (balanceResult.status === 'fulfilled') setWalletBalanceWei(balanceResult.value)

      setLoading(false)
      setBalanceLoading(false)
    }
    fetchData()
  }, [address, mounted])

  const filteredLoans = riskFilter === 'all' ? loans : loans.filter((l) => l.borrowerProfile.riskBand === riskFilter)
  const totalVolumeWei = loans.reduce((acc, l) => acc + l.amountWei, 0n)
  const avgInterest = loans.length > 0 ? loans.reduce((acc, l) => acc + l.interestRateBps, 0) / loans.length : 0
  const walletBalanceETH = walletBalanceWei != null ? Number(walletBalanceWei) / 1e18 : null
  const walletBalanceINR = walletBalanceETH != null ? walletBalanceETH * ethPriceINR : null

  if (!mounted) {
    return (
      <main className="min-h-screen bg-[#FAFAF5] flex items-center justify-center">
        <Loader2 size={40} className="animate-spin text-[#F0714A]" />
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#FAFAF5] py-12 px-4">
      <div className="max-w-5xl mx-auto">
        {/* Hero */}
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

        {/* Wallet + stats strip — only on marketplace tab */}
        {tab === 'marketplace' && !loading && !error && (
          <div className={cn(
            'grid gap-4 mb-8',
            isConnected ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4' : 'grid-cols-1 sm:grid-cols-3'
          )}>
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
                  <p className="font-display text-4xl text-white">--</p>
                ) : (
                  <>
                    <p className="font-display text-4xl text-white">{formatETH(walletBalanceWei, 4)} ETH</p>
                    {walletBalanceINR != null && ethPriceINR > 0 && (
                      <p className="font-heading text-white/80 text-sm">{formatINR(walletBalanceINR)}</p>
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
              <p className="font-display text-4xl text-[#1A2340]">{formatETH(totalVolumeWei, 4)} ETH</p>
            </div>
            <div className="card-retro p-4 text-center bg-[#1A2340]">
              <p className="font-sticker text-xs text-white/60 mb-1">AVG INTEREST</p>
              <p className="font-display text-4xl text-white">{(avgInterest / 100).toFixed(1)}%</p>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 mb-8 p-1 rounded-xl w-fit" style={{ backgroundColor: '#e5e7eb', border: '2px solid #1A2340' }}>
          <button
            onClick={() => setTab('marketplace')}
            className="flex items-center gap-2 px-5 py-2 rounded-lg font-sticker text-sm transition-all"
            style={{
              backgroundColor: tab === 'marketplace' ? '#1A2340' : 'transparent',
              color: tab === 'marketplace' ? 'white' : '#1A2340',
            }}
          >
            <LayoutDashboard size={14} />
            Marketplace
          </button>
          {isConnected && (
            <>
              <button
                onClick={() => setTab('active')}
                className="flex items-center gap-2 px-5 py-2 rounded-lg font-sticker text-sm transition-all"
                style={{
                  backgroundColor: tab === 'active' ? '#F0714A' : 'transparent',
                  color: tab === 'active' ? 'white' : '#1A2340',
                }}
              >
                <TrendingUp size={14} />
                My Active Loans
              </button>
              <button
                onClick={() => setTab('history')}
                className="flex items-center gap-2 px-5 py-2 rounded-lg font-sticker text-sm transition-all"
                style={{
                  backgroundColor: tab === 'history' ? '#7AC943' : 'transparent',
                  color: tab === 'history' ? 'white' : '#1A2340',
                }}
              >
                <History size={14} />
                History
              </button>
            </>
          )}
        </div>

        {/* ── MARKETPLACE TAB ── */}
        {tab === 'marketplace' && (
          <>
            {/* Risk filters */}
            <div className="flex flex-wrap gap-2 mb-8">
              {(['all', 'low', 'moderate', 'high'] as RiskFilter[]).map((risk) => (
                <button
                  key={risk}
                  onClick={() => setRiskFilter(risk)}
                  className={cn(
                    'px-4 py-2 rounded-full border-2 border-[#1A2340] font-sticker text-sm transition-colors',
                    riskFilter === risk ? 'bg-[#1A2340] text-white' : 'bg-white text-[#1A2340] hover:bg-[#1A2340]/10'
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
                {[...Array(4)].map((_, i) => <SkeletonCard key={i} />)}
              </div>
            )}
            {!loading && !error && filteredLoans.length === 0 && (
              <div className="card-retro p-12 text-center">
                <div className="text-6xl mb-4">🏜️</div>
                <h3 className="font-display text-3xl text-[#1A2340] mb-2">No Loan Requests</h3>
                <p className="font-heading text-[#1A2340]/60">
                  {riskFilter !== 'all'
                    ? `No ${riskFilter} risk loans available right now.`
                    : 'No loan requests live on Sepolia yet.'}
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
                  const borrowerRate = (loan.interestRateBps / 100).toFixed(1)
                  const withinRange = Number(borrowerRate) >= loan.suggestedInterestMin && Number(borrowerRate) <= loan.suggestedInterestMax

                  return (
                    <div key={loan.requestId} className="card-retro p-6 flex flex-col">
                      <div className="flex items-start justify-between gap-2 mb-4">
                        <div>
                          <p className="font-sticker text-xs text-[#1A2340]/50 mb-1">BORROWER</p>
                          <p className="font-heading font-semibold text-[#1A2340]">{truncateAddress(loan.borrowerAddress)}</p>
                        </div>
                        <div className="flex flex-col gap-1 items-end">
                          <TierBadge tier={loan.borrowerProfile.creditTier} />
                          <RiskBadge band={loan.borrowerProfile.riskBand} />
                        </div>
                      </div>

                      <div className="mb-3">
                        <span className="font-display text-4xl text-[#1A2340]">{amountETH} ETH</span>
                        <span className="font-heading text-[#1A2340]/60 ml-2 text-sm">(≈ {amountINR})</span>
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
                          <p className="font-heading text-[#1A2340] text-sm italic">&quot;{loan.purpose}&quot;</p>
                        </div>
                      )}

                      <div className={cn(
                        'rounded-lg p-2 mb-4 text-xs font-heading border',
                        withinRange ? 'bg-green-50 border-green-300 text-green-800' : 'bg-yellow-50 border-yellow-300 text-yellow-800'
                      )}>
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
          </>
        )}

        {/* ── MY ACTIVE LOANS TAB ── */}
        {tab === 'active' && address && (
          <MyLoansSection address={address} ethPrice={ethPriceINR} tab="active" />
        )}

        {/* ── HISTORY TAB ── */}
        {tab === 'history' && address && (
          <MyLoansSection address={address} ethPrice={ethPriceINR} tab="history" />
        )}
      </div>
    </main>
  )
}
