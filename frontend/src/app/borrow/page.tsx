'use client'

import { useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { useAccount } from 'wagmi'
import {
  Loader2,
  Wallet,
  ShieldCheck,
  FileText,
  HandCoins,
  CheckCircle2,
  Circle,
  AlertTriangle,
  TrendingUp,
  ArrowRight,
  RefreshCw,
  Clock,
  BadgeCheck,
} from 'lucide-react'
import { getBorrower, getETHPrice } from '@/lib/api'
import { formatINR, tierLabel, riskBandColor, MICROLEND_ABI, MICROLEND_ADDRESS } from '@/lib/contracts'
import { useReadContract, useReadContracts } from 'wagmi'
import { CreditLadder } from '@/components/CreditLadder'
import { CreditScoreNFT } from '@/components/CreditScoreNFT'

interface BorrowerProfile {
  isVerified: boolean
  creditTier: number
  completedLoans: number
  defaults: number
  maxLoanCapINR: number   // INR amount from Groq analysis
  stakePercent: number
  registeredAt: number
  hasStatement?: boolean
  analysis?: {
    risk_band: string
    max_loan_cap_inr: number
    stake_percent: number
    explanation: string
  } | null
}

type OnchainBorrowerProfileResult =
  | readonly [boolean, bigint, bigint, bigint, bigint, bigint, bigint, bigint]
  | readonly [boolean, bigint, bigint, bigint, bigint, bigint, bigint]
  | {
      isVerified: boolean
      creditTier: bigint
      completedLoans: bigint
      defaults: bigint
      maxLoanCap: bigint
      stakePercent: bigint
      registeredAt: bigint
      consecutiveOnTimePayments?: bigint
    }

function normalizeOnchainBorrowerProfile(result: OnchainBorrowerProfileResult | undefined) {
  if (!result) return null

  if (Array.isArray(result)) {
    return {
      isVerified: result[0],
      creditTier: Number(result[1]),
      completedLoans: Number(result[2]),
      defaults: Number(result[3]),
      maxLoanCap: result[4],
      stakePercent: Number(result[5]),
      registeredAt: Number(result[6]),
      consecutiveOnTimePayments: result.length > 7 ? Number(result[7]) : 0,
    }
  }

  return {
    isVerified: result.isVerified,
    creditTier: Number(result.creditTier),
    completedLoans: Number(result.completedLoans),
    defaults: Number(result.defaults),
    maxLoanCap: result.maxLoanCap,
    stakePercent: Number(result.stakePercent),
    registeredAt: Number(result.registeredAt),
    consecutiveOnTimePayments: result.consecutiveOnTimePayments != null ? Number(result.consecutiveOnTimePayments) : 0,
  }
}

function ConnectPrompt() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-6">
      <div className="card-retro p-10 max-w-md w-full text-center">
        <div
          className="w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6"
          style={{ backgroundColor: '#00AECC', border: '3px solid #1A2340', boxShadow: '4px 4px 0 #1A2340' }}
        >
          <Wallet size={36} color="white" />
        </div>
        <h2 className="font-heading text-4xl mb-3" style={{ color: '#1A2340' }}>
          CONNECT WALLET
        </h2>
        <p className="font-body text-base mb-8" style={{ color: '#5a6178' }}>
          Connect your wallet to access your borrower dashboard and manage your loans.
        </p>
        <div className="sticker inline-block" style={{ backgroundColor: '#F5C518', color: '#1A2340' }}>
          Use the Connect button in the navbar
        </div>
      </div>
    </div>
  )
}

function StepCard({
  number,
  icon,
  title,
  description,
  complete,
  actionLabel,
  actionHref,
}: {
  number: number
  icon: React.ReactNode
  title: string
  description: string
  complete: boolean
  actionLabel: string
  actionHref: string
}) {
  return (
    <div
      className="card-retro p-6 flex items-start gap-4"
      style={{ borderColor: complete ? '#7AC943' : '#1A2340' }}
    >
      <div
        className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 mt-1"
        style={{
          backgroundColor: complete ? '#7AC943' : '#F5C518',
          border: '2px solid #1A2340',
          boxShadow: '2px 2px 0 #1A2340',
        }}
      >
        <span className="font-sticker text-sm" style={{ color: '#1A2340' }}>
          {number}
        </span>
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span style={{ color: '#1A2340' }}>{icon}</span>
          <h3 className="font-heading text-xl" style={{ color: '#1A2340' }}>
            {title}
          </h3>
          {complete ? (
            <span className="sticker ml-auto text-xs" style={{ backgroundColor: '#7AC943', color: 'white' }}>
              Done
            </span>
          ) : (
            <span className="sticker ml-auto text-xs" style={{ backgroundColor: '#F0714A', color: 'white' }}>
              Pending
            </span>
          )}
        </div>
        <p className="font-body text-sm mb-4" style={{ color: '#5a6178' }}>
          {description}
        </p>
        {!complete && (
          <Link href={actionHref} className="btn-retro btn-retro-primary text-sm px-6 py-2">
            {actionLabel}
            <ArrowRight size={14} />
          </Link>
        )}
        {complete && (
          <div className="flex items-center gap-2" style={{ color: '#7AC943' }}>
            <CheckCircle2 size={16} />
            <span className="font-body text-sm font-medium">Completed</span>
          </div>
        )}
      </div>
    </div>
  )
}

function LoanRequestsList({ address, ethPrice }: { address: string; ethPrice: number }) {
  // 1. Read total request count
  const { data: countData } = useReadContract({
    address: MICROLEND_ADDRESS,
    abi: MICROLEND_ABI,
    functionName: 'requestCount',
  })
  const count = Number(countData ?? 0)

  // 2. Batch-read all loan requests
  const contracts = useMemo(
    () => Array.from({ length: count }, (_, i) => ({
      address: MICROLEND_ADDRESS,
      abi: MICROLEND_ABI,
      functionName: 'loanRequests' as const,
      args: [BigInt(i)] as const,
    })),
    [count]
  )
  const { data: allRequests, isLoading } = useReadContracts({ contracts })

  // 3. Filter to this borrower's requests
  const myRequests = useMemo(() => {
    if (!allRequests) return []
    return allRequests
      .map((r, i) => ({ id: i, data: r.result as readonly [string, bigint, bigint, bigint, string, bigint, boolean, bigint] | undefined }))
      .filter(r => r.data && r.data[0]?.toLowerCase() === address.toLowerCase())
  }, [allRequests, address])

  return (
    <div className="mb-8">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <h2 className="font-heading text-3xl" style={{ color: '#1A2340' }}>
          YOUR LOAN REQUESTS
        </h2>
        <Link href="/borrow/request" className="btn-retro btn-retro-primary text-sm px-6 py-2">
          <HandCoins size={16} />
          New Loan Request
        </Link>
      </div>

      {isLoading && (
        <div className="flex items-center justify-center py-10">
          <Loader2 size={28} className="animate-spin" style={{ color: '#00AECC' }} />
        </div>
      )}

      {!isLoading && myRequests.length === 0 && (
        <div className="card-retro p-10 text-center">
          <Circle size={48} className="mx-auto mb-4" style={{ color: '#d1d5db' }} />
          <p className="font-body text-base mb-4" style={{ color: '#5a6178' }}>
            No loan requests yet. Create your first!
          </p>
          <Link href="/borrow/request" className="btn-retro btn-retro-primary text-sm px-8 py-2">
            Create Loan Request <ArrowRight size={14} />
          </Link>
        </div>
      )}

      {!isLoading && myRequests.length > 0 && (
        <div className="flex flex-col gap-4">
          {myRequests.map(({ id, data }) => {
            if (!data) return null
            const [, amount, tenureMonths, interestRateBps, purpose, stakeAmount, isActive] = data
            const amountETH = Number(amount) / 1e18
            const stakeETH  = Number(stakeAmount) / 1e18
            const amountINR = amountETH * ethPrice
            const apr = Number(interestRateBps) / 100

            return (
              <div key={id} className="card-retro p-5 flex flex-col sm:flex-row sm:items-center gap-4">
                {/* Status badge */}
                <div className="flex-shrink-0">
                  {isActive ? (
                    <span className="sticker text-xs" style={{ backgroundColor: '#F5C518', color: '#1A2340' }}>
                      <Clock size={11} className="inline mr-1" />Awaiting Lender
                    </span>
                  ) : (
                    <span className="sticker text-xs" style={{ backgroundColor: '#7AC943', color: 'white' }}>
                      <BadgeCheck size={11} className="inline mr-1" />Funded
                    </span>
                  )}
                </div>

                {/* Details */}
                <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div>
                    <p className="font-sticker text-xs mb-0.5" style={{ color: '#5a6178' }}>AMOUNT</p>
                    <p className="font-heading text-base" style={{ color: '#1A2340' }}>
                      {amountETH.toFixed(4)} ETH
                    </p>
                    {ethPrice > 0 && (
                      <p className="font-body text-xs" style={{ color: '#5a6178' }}>≈ {formatINR(amountINR)}</p>
                    )}
                  </div>
                  <div>
                    <p className="font-sticker text-xs mb-0.5" style={{ color: '#5a6178' }}>TENURE</p>
                    <p className="font-heading text-base" style={{ color: '#1A2340' }}>{Number(tenureMonths)}m</p>
                  </div>
                  <div>
                    <p className="font-sticker text-xs mb-0.5" style={{ color: '#5a6178' }}>INTEREST</p>
                    <p className="font-heading text-base" style={{ color: '#1A2340' }}>{apr}% APR</p>
                  </div>
                  <div>
                    <p className="font-sticker text-xs mb-0.5" style={{ color: '#5a6178' }}>STAKE LOCKED</p>
                    <p className="font-heading text-base" style={{ color: '#F0714A' }}>{stakeETH.toFixed(4)} ETH</p>
                  </div>
                </div>

                {/* Purpose */}
                {purpose && (
                  <p className="font-body text-xs sm:max-w-[160px] truncate" style={{ color: '#5a6178' }}>
                    &quot;{purpose}&quot;
                  </p>
                )}

                {/* Request ID */}
                <div className="flex-shrink-0 text-right">
                  <p className="font-sticker text-xs" style={{ color: '#5a6178' }}>ID #{id}</p>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

export default function BorrowPage() {
  const { address, isConnected } = useAccount()
  const [mounted, setMounted] = useState(false)
  const [profile, setProfile] = useState<BorrowerProfile | null>(null)
  const [ethPrice, setEthPrice] = useState<number>(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => { setMounted(true) }, [])

  // Read live on-chain stats (creditTier, completedLoans, defaults) directly from contract
  const { data: onchainProfile, refetch: refetchOnchain } = useReadContract({
    address: MICROLEND_ADDRESS,
    abi: MICROLEND_ABI,
    functionName: 'getBorrowerProfile',
    args: address ? [address as `0x${string}`] : undefined,
    query: {
      enabled: !!address && mounted,
      refetchOnMount: 'always',
    },
  })

  const fetchData = async () => {
    if (!address) return
    setLoading(true)
    setError(null)
    try {
      const [borrowerRes, priceRes] = await Promise.all([
        getBorrower(address).catch((err: { response?: { status?: number } }) => {
          if (err?.response?.status === 404) return { data: null }
          throw err
        }),
        getETHPrice(),
      ])
      setProfile(borrowerRes.data)
      setEthPrice(priceRes.data?.ethPriceINR ?? 0)
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to load profile'
      setError(msg)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!mounted || !isConnected || !address) return
    fetchData()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address, isConnected, mounted])

  // Pre-hydration: render a neutral spinner — identical on server and client
  if (!mounted) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <Loader2 size={36} className="animate-spin" style={{ color: '#00AECC' }} />
      </div>
    )
  }

  if (!isConnected) return <ConnectPrompt />

  // Max cap is stored as INR by the Groq analysis route; convert to ETH for display
  const maxCapINR = profile?.maxLoanCapINR ?? profile?.analysis?.max_loan_cap_inr ?? 0
  const maxCapETH = ethPrice > 0 ? maxCapINR / ethPrice : 0

  const isIdentityVerified = profile?.isVerified ?? false
  const hasStatement = profile?.hasStatement ?? false
  const allStepsComplete = isIdentityVerified && hasStatement

  const normalizedOnchainProfile = normalizeOnchainBorrowerProfile(
    onchainProfile as OnchainBorrowerProfileResult | undefined
  )
  const tierNum = normalizedOnchainProfile?.creditTier ?? (profile?.creditTier ?? 0)
  const completedLoans = normalizedOnchainProfile?.completedLoans ?? (profile?.completedLoans ?? 0)
  const defaults = normalizedOnchainProfile?.defaults ?? (profile?.defaults ?? 0)
  const streak = normalizedOnchainProfile?.consecutiveOnTimePayments ?? 0
  const tierBadgeColors: Record<number, { bg: string; text: string }> = {
    0: { bg: '#e5e7eb', text: '#374151' },
    1: { bg: '#DBEAFE', text: '#1D4ED8' },
    2: { bg: '#FEF9C3', text: '#92400E' },
    3: { bg: '#DCFCE7', text: '#15803D' },
  }
  const tierBadge = tierBadgeColors[tierNum] ?? tierBadgeColors[0]

  return (
    <div className="pt-16 min-h-screen" style={{ backgroundColor: '#FAFAF5' }}>
      <div className="max-w-5xl mx-auto px-6 py-10">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-8 flex-wrap">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="font-heading text-4xl md:text-5xl" style={{ color: '#1A2340' }}>
                BORROWER DASHBOARD
              </h1>
              <span
                className="sticker text-sm"
                style={{ backgroundColor: tierBadge.bg, color: tierBadge.text, border: '2px solid #1A2340' }}
              >
                Tier {tierNum}
              </span>
            </div>
            <p className="font-body text-sm" style={{ color: '#5a6178' }}>
              {address?.slice(0, 6)}...{address?.slice(-4)}
            </p>
          </div>
          <button
            onClick={() => {
              fetchData()
              refetchOnchain()
            }}
            className="btn-retro btn-retro-secondary text-sm px-4 py-2 flex items-center gap-2"
          >
            <RefreshCw size={14} />
            Refresh
          </button>
        </div>

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center py-16">
            <Loader2 size={40} className="animate-spin" style={{ color: '#00AECC' }} />
          </div>
        )}

        {/* Error */}
        {error && !loading && (
          <div
            className="card-retro p-4 mb-6 flex items-center gap-3"
            style={{ borderColor: '#F0714A' }}
          >
            <AlertTriangle size={20} color="#F0714A" />
            <span className="font-body text-sm" style={{ color: '#F0714A' }}>
              {error}
            </span>
          </div>
        )}

        {!loading && (
          <>
            {/* Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
              {/* Credit Tier */}
              <div className="card-retro p-5 text-center">
                <div className="font-sticker text-xs mb-1" style={{ color: '#5a6178' }}>
                  CREDIT TIER
                </div>
                <div className="font-heading text-5xl mb-1" style={{ color: '#00AECC' }}>
                  {tierNum}
                </div>
                <div
                  className="sticker text-xs inline-block"
                  style={{ backgroundColor: tierBadge.bg, color: tierBadge.text }}
                >
                  {tierLabel(tierNum)}
                </div>
              </div>

              {/* Loan Cap */}
              <div className="card-retro p-5 text-center">
                <div className="font-sticker text-xs mb-1" style={{ color: '#5a6178' }}>
                  LOAN CAP
                </div>
                <div className="font-heading text-2xl mb-1" style={{ color: '#1A2340' }}>
                  {maxCapETH.toFixed(4)} ETH
                </div>
                {ethPrice > 0 && (
                  <div className="font-body text-xs" style={{ color: '#5a6178' }}>
                    ≈ {formatINR(maxCapINR)}
                  </div>
                )}
              </div>

              {/* Completed Loans */}
              <div className="card-retro p-5 text-center">
                <div className="font-sticker text-xs mb-1" style={{ color: '#5a6178' }}>
                  COMPLETED
                </div>
                <div className="font-heading text-5xl mb-1" style={{ color: '#7AC943' }}>
                  {completedLoans}
                </div>
                <div className="font-body text-xs" style={{ color: '#5a6178' }}>
                  Loans Repaid
                </div>
              </div>

              {/* Defaults */}
              <div className="card-retro p-5 text-center">
                <div className="font-sticker text-xs mb-1" style={{ color: '#5a6178' }}>
                  DEFAULTS
                </div>
                <div
                  className="font-heading text-5xl mb-1"
                  style={{ color: defaults > 0 ? '#F0714A' : '#1A2340' }}
                >
                  {defaults}
                </div>
                <div className="font-body text-xs" style={{ color: '#5a6178' }}>
                  Missed Payments
                </div>
              </div>
            </div>

            {/* Eligibility Summary (if analysis available) */}
            {profile?.analysis && (
              <div className="card-retro p-6 mb-8" style={{ backgroundColor: '#f0f9ff' }}>
                <div className="flex items-center gap-2 mb-4">
                  <TrendingUp size={20} color="#00AECC" />
                  <h2 className="font-heading text-2xl" style={{ color: '#1A2340' }}>
                    ELIGIBILITY SUMMARY
                  </h2>
                  <span
                    className="sticker text-xs ml-auto"
                    style={{ backgroundColor: '#00AECC', color: 'white' }}
                  >
                    AI Assessed
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
                  <div>
                    <div className="font-sticker text-xs mb-1" style={{ color: '#5a6178' }}>
                      RISK BAND
                    </div>
                    <div
                      className={`font-heading text-xl capitalize ${riskBandColor(profile.analysis.risk_band)}`}
                    >
                      {profile.analysis.risk_band}
                    </div>
                  </div>
                  <div>
                    <div className="font-sticker text-xs mb-1" style={{ color: '#5a6178' }}>
                      RECOMMENDED CAP
                    </div>
                    <div className="font-heading text-xl" style={{ color: '#1A2340' }}>
                      {formatINR(profile.analysis.max_loan_cap_inr ?? 0)}
                    </div>
                  </div>
                  <div>
                    <div className="font-sticker text-xs mb-1" style={{ color: '#5a6178' }}>
                      STAKE REQUIRED
                    </div>
                    <div className="font-heading text-xl" style={{ color: '#1A2340' }}>
                      {profile.analysis.stake_percent}%
                    </div>
                  </div>
                </div>
                <p className="font-body text-sm leading-relaxed" style={{ color: '#5a6178' }}>
                  {profile.analysis.explanation}
                </p>
              </div>
            )}

            {/* Credit Score NFT */}
            {allStepsComplete && address && (
              <CreditScoreNFT address={address} />
            )}

            {/* Credit Ladder */}
            {allStepsComplete && (
              <CreditLadder streak={streak} />
            )}

            {/* Onboarding Steps */}
            {!allStepsComplete && (
              <div className="mb-8">
                <h2 className="font-heading text-3xl mb-5" style={{ color: '#1A2340' }}>
                  COMPLETE YOUR PROFILE
                </h2>
                <div className="flex flex-col gap-4">
                  <StepCard
                    number={1}
                    icon={<ShieldCheck size={18} />}
                    title="Verify Identity"
                    description="Prove your identity with Anon Aadhaar ZK proof. Your personal data stays private — only the proof goes on-chain."
                    complete={isIdentityVerified}
                    actionLabel="Verify Now"
                    actionHref="/borrow/onboard"
                  />
                  <StepCard
                    number={2}
                    icon={<FileText size={18} />}
                    title="Upload Bank Statement"
                    description="Upload your last 3–6 months bank statement. Our AI analyzes it to determine your credit tier and loan cap."
                    complete={hasStatement}
                    actionLabel="Upload Statement"
                    actionHref="/borrow/onboard"
                  />
                  <StepCard
                    number={3}
                    icon={<HandCoins size={18} />}
                    title="Create Loan Request"
                    description="Once verified and assessed, create your first loan request and get funded by lenders in the marketplace."
                    complete={false}
                    actionLabel="Request a Loan"
                    actionHref="/borrow/request"
                  />
                </div>
              </div>
            )}

            {/* Active section (all steps done) */}
            {allStepsComplete && (
              <LoanRequestsList
                address={address!}
                ethPrice={ethPrice}
              />
            )}

            {/* Quick links */}
            <div className="flex flex-wrap gap-3">
              <Link href="/borrow/repay" className="btn-retro btn-retro-accent text-sm px-6 py-2">
                Repayment Dashboard
                <ArrowRight size={14} />
              </Link>
              <Link href="/borrow/onboard" className="btn-retro btn-retro-secondary text-sm px-6 py-2">
                Onboarding
                <ArrowRight size={14} />
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
