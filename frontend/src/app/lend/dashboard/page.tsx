'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  useAccount,
  useReadContract,
  useReadContracts,
} from 'wagmi'
import {
  Loader2,
  Wallet,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Coins,
  TrendingUp,
  AlertOctagon,
  History,
  LayoutDashboard,
  ExternalLink,
} from 'lucide-react'
import { getETHPrice } from '@/lib/api'
import {
  MICROLEND_ABI,
  MICROLEND_ADDRESS,
  formatINR,
  bpsToPercent,
} from '@/lib/contracts'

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

type Tab = 'active' | 'history'

function ConnectPrompt() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-6">
      <div className="card-retro p-10 max-w-md w-full text-center">
        <div
          className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"
          style={{ backgroundColor: '#F0714A', border: '3px solid #1A2340', boxShadow: '4px 4px 0 #1A2340' }}
        >
          <Wallet size={36} color="white" />
        </div>
        <h2 className="font-heading text-4xl mb-3" style={{ color: '#1A2340' }}>CONNECT WALLET</h2>
        <p className="font-body text-base mb-6" style={{ color: '#5a6178' }}>
          Connect your wallet to view your lending portfolio.
        </p>
        <div className="sticker inline-block" style={{ backgroundColor: '#F5C518', color: '#1A2340' }}>
          Use the Connect button in the navbar
        </div>
      </div>
    </div>
  )
}

function truncate(addr: string) {
  return `${addr.slice(0, 6)}…${addr.slice(-4)}`
}

function StatusBadge({ loan }: { loan: ActiveLoan }) {
  if (loan.isDefaulted) return (
    <span className="sticker text-xs" style={{ backgroundColor: '#F0714A', color: 'white' }}>Defaulted</span>
  )
  if (!loan.isActive) return (
    <span className="sticker text-xs" style={{ backgroundColor: '#7AC943', color: 'white' }}>Completed</span>
  )
  return (
    <span className="sticker text-xs" style={{ backgroundColor: '#00AECC', color: 'white' }}>Active</span>
  )
}

function LoanCard({ loan, ethPrice }: { loan: ActiveLoan; ethPrice: number }) {
  const principalETH = Number(loan.principal) / 1e18
  const remainingETH = Number(loan.remainingPrincipal) / 1e18
  const repaidETH = Number(loan.totalRepaid) / 1e18
  const emiETH = Number(loan.monthlyEMI) / 1e18
  const stakeETH = Number(loan.stakeAmount) / 1e18

  const progressPct = loan.tenureMonths > 0
    ? Math.min(100, Math.round((loan.installmentsPaid / loan.tenureMonths) * 100))
    : 0

  const principalINR = principalETH * ethPrice
  const repaidINR = repaidETH * ethPrice

  const nextDueDateStr = loan.nextDueDate && loan.isActive
    ? new Date(loan.nextDueDate * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—'

  const startDateStr = loan.startDate
    ? new Date(loan.startDate * 1000).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—'

  const now = Date.now() / 1000
  const daysLeft = loan.nextDueDate ? Math.floor((loan.nextDueDate - now) / 86400) : null

  // Total interest borrower will pay → lender's yield
  const monthlyRate = loan.interestRateBps / 100 / 12 / 100
  const totalRepayment = monthlyRate === 0
    ? principalETH
    : principalETH * monthlyRate * Math.pow(1 + monthlyRate, loan.tenureMonths) /
      (Math.pow(1 + monthlyRate, loan.tenureMonths) - 1) * loan.tenureMonths
  const totalInterest = Math.max(0, totalRepayment - principalETH)

  return (
    <div
      className="card-retro p-6"
      style={{
        borderColor: loan.isDefaulted ? '#F0714A' : loan.isActive ? '#1A2340' : '#7AC943',
        borderWidth: loan.isDefaulted || !loan.isActive ? 3 : 2,
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-heading text-xl" style={{ color: '#1A2340' }}>Loan #{loan.loanId}</span>
            <StatusBadge loan={loan} />
          </div>
          <p className="font-body text-xs" style={{ color: '#5a6178' }}>
            Borrower: {truncate(loan.borrower)}
          </p>
          <p className="font-body text-xs" style={{ color: '#5a6178' }}>
            Started: {startDateStr}
          </p>
        </div>
        <div className="text-right">
          <div className="font-heading text-2xl" style={{ color: '#F0714A' }}>
            {principalETH.toFixed(4)} ETH
          </div>
          {ethPrice > 0 && (
            <div className="font-body text-xs" style={{ color: '#5a6178' }}>≈ {formatINR(principalINR)}</div>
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
            <div className="font-body text-xs" style={{ color: '#5a6178' }}>≈ {formatINR(repaidINR)}</div>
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
            {loan.installmentsPaid}/{loan.tenureMonths} installments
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
            Stake locked: <strong style={{ color: '#1A2340' }}>{stakeETH.toFixed(5)} ETH</strong>
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <TrendingUp size={14} style={{ color: '#7AC943' }} />
          <span className="font-body" style={{ color: '#5a6178' }}>
            Total yield: <strong style={{ color: '#7AC943' }}>+{totalInterest.toFixed(5)} ETH</strong>
          </span>
        </div>
      </div>

      {/* Due-soon warning */}
      {loan.isActive && daysLeft !== null && daysLeft >= 0 && daysLeft <= 3 && (
        <div
          className="flex items-center gap-2 rounded-lg px-3 py-2 mt-3"
          style={{ backgroundColor: '#FEF9C3', border: '1px solid #F5C518' }}
        >
          <AlertOctagon size={14} style={{ color: '#92400E' }} />
          <p className="font-body text-xs" style={{ color: '#92400E' }}>
            {daysLeft === 0 ? 'EMI due today!' : `EMI due in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`}
          </p>
        </div>
      )}

      {/* Missed payments warning */}
      {loan.installmentsMissed > 0 && (
        <div
          className="flex items-center gap-2 rounded-lg px-3 py-2 mt-3"
          style={{ backgroundColor: '#FEF2F2', border: '1px solid #F0714A' }}
        >
          <AlertOctagon size={14} color="#F0714A" />
          <p className="font-body text-xs" style={{ color: '#F0714A' }}>
            {loan.installmentsMissed} missed payment{loan.installmentsMissed > 1 ? 's' : ''}
            {!loan.isDefaulted && ' — consider marking as default'}
          </p>
        </div>
      )}

      {/* Completed celebration */}
      {!loan.isActive && !loan.isDefaulted && (
        <div
          className="flex items-center gap-2 rounded-lg px-3 py-2 mt-3"
          style={{ backgroundColor: '#f0fff4', border: '1px solid #7AC943' }}
        >
          <CheckCircle2 size={14} color="#7AC943" />
          <p className="font-body text-xs" style={{ color: '#15803D' }}>
            Loan fully repaid. You earned {totalInterest.toFixed(5)} ETH in interest.
          </p>
        </div>
      )}

      {/* Etherscan link */}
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

function LenderLoans({ address, ethPrice }: { address: string; ethPrice: number }) {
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

  const [tab, setTab] = useState<Tab>('active')

  const isLoading = countLoading || loansLoading

  const allMyLoans: ActiveLoan[] = (loansRaw ?? []).flatMap((result, i) => {
    if (result.status !== 'success') return []
    const r = result.result as readonly [
      string, string, bigint, bigint, bigint, bigint, bigint,
      bigint, bigint, bigint, boolean, boolean, bigint, bigint, bigint
    ]
    const [borrower, lender, principal, remainingPrincipal, interestRateBps, tenureMonths, monthlyEMI,
      totalRepaid, nextDueDate, startDate, isActive, isDefaulted, installmentsPaid, installmentsMissed, stakeAmount] = r

    if (lender.toLowerCase() !== address.toLowerCase()) return []
    if (lender === '0x0000000000000000000000000000000000000000') return []

    return [{
      loanId: i,
      borrower,
      lender,
      principal,
      remainingPrincipal,
      interestRateBps: Number(interestRateBps),
      tenureMonths: Number(tenureMonths),
      monthlyEMI,
      totalRepaid,
      nextDueDate: Number(nextDueDate),
      startDate: Number(startDate),
      isActive,
      isDefaulted,
      installmentsPaid: Number(installmentsPaid),
      installmentsMissed: Number(installmentsMissed),
      stakeAmount,
    }]
  })

  const activeLoans = allMyLoans.filter((l) => l.isActive)
  const historyLoans = allMyLoans.filter((l) => !l.isActive)

  // Portfolio stats
  const totalDeployed = allMyLoans.reduce((s, l) => s + Number(l.principal) / 1e18, 0)
  const totalRepaidETH = allMyLoans.reduce((s, l) => s + Number(l.totalRepaid) / 1e18, 0)
  const completedCount = historyLoans.filter((l) => !l.isDefaulted).length
  const defaultedCount = historyLoans.filter((l) => l.isDefaulted).length

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={40} className="animate-spin" style={{ color: '#F0714A' }} />
      </div>
    )
  }

  if (allMyLoans.length === 0) {
    return (
      <div className="card-retro p-12 text-center">
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
          style={{ backgroundColor: '#F5C518', border: '3px solid #1A2340', boxShadow: '4px 4px 0 #1A2340' }}
        >
          <TrendingUp size={28} color="#1A2340" />
        </div>
        <h2 className="font-heading text-3xl mb-2" style={{ color: '#1A2340' }}>NO LOANS YET</h2>
        <p className="font-body text-base mb-6" style={{ color: '#5a6178' }}>
          You haven&apos;t funded any loans yet. Browse the marketplace to start earning.
        </p>
        <Link href="/lend" className="btn-retro btn-retro-primary text-sm px-8 py-2">
          Browse Marketplace
        </Link>
      </div>
    )
  }

  return (
    <div>
      {/* Portfolio summary cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="card-retro p-4 text-center" style={{ backgroundColor: '#F0714A' }}>
          <div className="font-sticker text-xs text-white/80 mb-1">TOTAL DEPLOYED</div>
          <div className="font-heading text-2xl text-white">{totalDeployed.toFixed(4)} ETH</div>
          {ethPrice > 0 && (
            <div className="font-body text-xs text-white/70">{formatINR(totalDeployed * ethPrice)}</div>
          )}
        </div>
        <div className="card-retro p-4 text-center" style={{ backgroundColor: '#7AC943' }}>
          <div className="font-sticker text-xs text-white/80 mb-1">TOTAL RECEIVED</div>
          <div className="font-heading text-2xl text-white">{totalRepaidETH.toFixed(4)} ETH</div>
          {ethPrice > 0 && (
            <div className="font-body text-xs text-white/70">{formatINR(totalRepaidETH * ethPrice)}</div>
          )}
        </div>
        <div className="card-retro p-4 text-center" style={{ backgroundColor: '#00AECC' }}>
          <div className="font-sticker text-xs text-white/80 mb-1">ACTIVE LOANS</div>
          <div className="font-heading text-4xl text-white">{activeLoans.length}</div>
        </div>
        <div className="card-retro p-4 text-center" style={{ backgroundColor: '#1A2340' }}>
          <div className="font-sticker text-xs text-white/60 mb-1">COMPLETED</div>
          <div className="font-heading text-4xl text-white">{completedCount}</div>
          {defaultedCount > 0 && (
            <div className="font-body text-xs" style={{ color: '#F0714A' }}>{defaultedCount} defaulted</div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 p-1 rounded-xl w-fit" style={{ backgroundColor: '#e5e7eb', border: '2px solid #1A2340' }}>
        <button
          onClick={() => setTab('active')}
          className="flex items-center gap-2 px-5 py-2 rounded-lg font-sticker text-sm transition-all"
          style={{
            backgroundColor: tab === 'active' ? '#1A2340' : 'transparent',
            color: tab === 'active' ? 'white' : '#1A2340',
          }}
        >
          <LayoutDashboard size={14} />
          Active ({activeLoans.length})
        </button>
        <button
          onClick={() => setTab('history')}
          className="flex items-center gap-2 px-5 py-2 rounded-lg font-sticker text-sm transition-all"
          style={{
            backgroundColor: tab === 'history' ? '#1A2340' : 'transparent',
            color: tab === 'history' ? 'white' : '#1A2340',
          }}
        >
          <History size={14} />
          History ({historyLoans.length})
        </button>
      </div>

      {/* Active tab */}
      {tab === 'active' && (
        <>
          {activeLoans.length === 0 ? (
            <div className="card-retro p-8 text-center">
              <CheckCircle2 size={40} className="mx-auto mb-3" color="#7AC943" />
              <h3 className="font-heading text-2xl mb-2" style={{ color: '#1A2340' }}>ALL LOANS SETTLED</h3>
              <p className="font-body text-sm" style={{ color: '#5a6178' }}>
                No active loans — all repaid. Check the History tab.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {activeLoans.map((loan) => (
                <LoanCard key={loan.loanId} loan={loan} ethPrice={ethPrice} />
              ))}
            </div>
          )}
        </>
      )}

      {/* History tab */}
      {tab === 'history' && (
        <>
          {historyLoans.length === 0 ? (
            <div className="card-retro p-8 text-center">
              <History size={40} className="mx-auto mb-3" style={{ color: '#5a6178' }} />
              <h3 className="font-heading text-2xl mb-2" style={{ color: '#1A2340' }}>NO HISTORY YET</h3>
              <p className="font-body text-sm" style={{ color: '#5a6178' }}>
                Completed and defaulted loans will appear here.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-6">
              {historyLoans.map((loan) => (
                <LoanCard key={loan.loanId} loan={loan} ethPrice={ethPrice} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

export default function LenderDashboard() {
  const { address, isConnected } = useAccount()
  const [mounted, setMounted] = useState(false)
  const [ethPrice, setEthPrice] = useState(0)

  useEffect(() => { setMounted(true) }, [])

  useEffect(() => {
    if (!mounted) return
    getETHPrice().then((r) => setEthPrice(r.data?.ethPriceINR ?? 0)).catch(() => {})
  }, [mounted])

  if (!mounted) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FAFAF5' }}>
        <Loader2 size={40} className="animate-spin" style={{ color: '#F0714A' }} />
      </div>
    )
  }

  if (!isConnected || !address) return <ConnectPrompt />

  return (
    <div className="pt-16 min-h-screen" style={{ backgroundColor: '#FAFAF5' }}>
      <div className="max-w-4xl mx-auto px-6 py-10">
        {/* Back */}
        <Link
          href="/lend"
          className="inline-flex items-center gap-2 font-body text-sm mb-6 hover:opacity-70 transition-opacity"
          style={{ color: '#1A2340' }}
        >
          <ArrowLeft size={16} />
          Back to Marketplace
        </Link>

        {/* Header */}
        <div className="mb-8">
          <span className="sticker inline-block mb-3" style={{ backgroundColor: '#F0714A', color: 'white' }}>
            My Portfolio
          </span>
          <h1 className="font-heading text-4xl md:text-5xl" style={{ color: '#1A2340' }}>
            LENDER DASHBOARD
          </h1>
          <p className="font-body text-sm mt-1" style={{ color: '#5a6178' }}>
            {address.slice(0, 6)}...{address.slice(-4)}
          </p>
        </div>

        <LenderLoans address={address} ethPrice={ethPrice} />
      </div>
    </div>
  )
}
