'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useAccount, useWriteContract, useWaitForTransactionReceipt } from 'wagmi'
import {
  Loader2,
  Wallet,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Info,
} from 'lucide-react'
import { getBorrower, getETHPrice } from '@/lib/api'
import {
  MICROLEND_ABI,
  MICROLEND_ADDRESS,
  formatETH,
  formatINR,
  parseETH,
} from '@/lib/contracts'

interface BorrowerProfile {
  isVerified: boolean
  creditTier: number
  maxLoanCapINR: number
  stakePercent: number
  hasStatement?: boolean
  analysis?: {
    risk_band: string
    max_loan_cap_inr: number
    stake_percent: number
    explanation: string
  } | null
}

const TENURE_OPTIONS = [1, 2, 3, 6, 12]
const TENURE_MIN = 1
const TENURE_MAX = 60

const RISK_RATE_HINTS: Record<string, { min: number; max: number; label: string }> = {
  low: { min: 8, max: 10, label: '8–10%' },
  moderate: { min: 10, max: 14, label: '10–14%' },
  high: { min: 14, max: 18, label: '14–18%' },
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
        <p className="font-body text-base mb-6" style={{ color: '#5a6178' }}>
          Connect your wallet to create a loan request.
        </p>
        <div className="sticker inline-block" style={{ backgroundColor: '#F5C518', color: '#1A2340' }}>
          Use the Connect button in the navbar
        </div>
      </div>
    </div>
  )
}

export default function RequestLoanPage() {
  const { address, isConnected } = useAccount()
  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])

  const [profile, setProfile] = useState<BorrowerProfile | null>(null)
  const [ethPrice, setEthPrice] = useState<number>(0)
  const [loadingProfile, setLoadingProfile] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)

  // Form state
  const [amountETH, setAmountETH] = useState('')
  const [tenure, setTenure] = useState(3)
  const [interestRate, setInterestRate] = useState('')
  const [purpose, setPurpose] = useState('')
  const [formError, setFormError] = useState<string | null>(null)

  const { writeContract, data: txHash, isPending: isWritePending, error: writeError } = useWriteContract()
  const { isLoading: isTxLoading, isSuccess: isTxSuccess } =
    useWaitForTransactionReceipt({ hash: txHash })

  const fetchData = useCallback(async () => {
    if (!address) return
    setLoadingProfile(true)
    setProfileError(null)
    try {
      const [borrowerRes, priceRes] = await Promise.all([getBorrower(address), getETHPrice()])
      setProfile(borrowerRes.data)
      setEthPrice(priceRes.data?.ethPriceINR ?? 0)
    } catch (e: unknown) {
      setProfileError(e instanceof Error ? e.message : 'Failed to load profile')
    } finally {
      setLoadingProfile(false)
    }
  }, [address])

  useEffect(() => {
    if (isConnected && address) fetchData()
  }, [isConnected, address, fetchData])

  if (!mounted) return (
    <div className="pt-16 min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FAFAF5' }}>
      <Loader2 size={40} className="animate-spin" style={{ color: '#00AECC' }} />
    </div>
  )

  if (!isConnected) return <ConnectPrompt />

  // Derived values — max cap stored as INR, convert to ETH with live price
  const maxCapINR = profile?.maxLoanCapINR ?? profile?.analysis?.max_loan_cap_inr ?? 0
  const maxCapETH = ethPrice > 0 && maxCapINR > 0 ? maxCapINR / ethPrice : 0
  const maxCapWei = BigInt(Math.round(maxCapETH * 1e18))
  const stakePercent = profile?.stakePercent ?? profile?.analysis?.stake_percent ?? 20
  const riskBand = profile?.analysis?.risk_band ?? 'moderate'
  const rateHint = RISK_RATE_HINTS[riskBand] ?? RISK_RATE_HINTS.moderate

  const amountNum = parseFloat(amountETH) || 0
  const amountWei = parseETH(amountETH)
  const stakeWei = (amountWei * BigInt(stakePercent)) / 100n
  const stakeETH = Number(stakeWei) / 1e18
  const stakeINR = stakeETH * ethPrice
  const amountINR = amountNum * ethPrice
  const totalCostETH = amountNum + stakeETH

  const interestNum = parseFloat(interestRate) || 0
  const interestBps = Math.round(interestNum * 100)

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    if (!amountNum || amountNum <= 0) {
      setFormError('Enter a valid loan amount.')
      return
    }
    if (amountNum > maxCapETH && maxCapETH > 0) {
      setFormError(`Amount exceeds your max loan cap of ${maxCapETH.toFixed(4)} ETH.`)
      return
    }
    if (!interestNum || interestNum < 0 || interestNum > 20) {
      setFormError('Interest rate must be between 0% and 20%.')
      return
    }
    if (!purpose.trim()) {
      setFormError('Please enter a loan purpose.')
      return
    }

    writeContract({
      address: MICROLEND_ADDRESS,
      abi: MICROLEND_ABI,
      functionName: 'createLoanRequest',
      args: [amountWei, BigInt(tenure), BigInt(interestBps), purpose],
      value: stakeWei,
    })
  }

  const isPending = isWritePending || isTxLoading

  return (
    <div className="pt-16 min-h-screen" style={{ backgroundColor: '#FAFAF5' }}>
      <div className="max-w-2xl mx-auto px-6 py-10">
        {/* Back link */}
        <Link
          href="/borrow"
          className="inline-flex items-center gap-2 font-body text-sm mb-6 hover:opacity-70 transition-opacity"
          style={{ color: '#1A2340' }}
        >
          <ArrowLeft size={16} />
          Back to Dashboard
        </Link>

        <div className="mb-8">
          <span className="sticker inline-block mb-3" style={{ backgroundColor: '#F0714A', color: 'white' }}>
            New Request
          </span>
          <h1 className="font-heading text-4xl md:text-5xl" style={{ color: '#1A2340' }}>
            CREATE LOAN REQUEST
          </h1>
        </div>

        {/* Loading profile */}
        {loadingProfile && (
          <div className="flex items-center justify-center py-10">
            <Loader2 size={36} className="animate-spin" style={{ color: '#00AECC' }} />
          </div>
        )}

        {/* Profile error */}
        {profileError && !loadingProfile && (
          <div className="card-retro p-4 mb-6 flex items-center gap-3" style={{ borderColor: '#F0714A' }}>
            <AlertTriangle size={18} color="#F0714A" />
            <span className="font-body text-sm" style={{ color: '#F0714A' }}>
              {profileError}
            </span>
          </div>
        )}

        {/* Success state */}
        {isTxSuccess && txHash && (
          <div className="card-retro p-8 text-center" style={{ borderColor: '#7AC943' }}>
            <div
              className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
              style={{ backgroundColor: '#7AC943', border: '3px solid #1A2340', boxShadow: '4px 4px 0 #1A2340' }}
            >
              <CheckCircle2 size={32} color="white" />
            </div>
            <h2 className="font-heading text-3xl mb-2" style={{ color: '#1A2340' }}>
              REQUEST SUBMITTED!
            </h2>
            <p className="font-body text-sm mb-6" style={{ color: '#5a6178' }}>
              Your loan request is live on the marketplace. Lenders can now fund it.
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <a
                href={`https://sepolia.etherscan.io/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-retro btn-retro-secondary text-sm px-6 py-2"
              >
                View on Etherscan
                <ExternalLink size={14} />
              </a>
              <Link href="/borrow" className="btn-retro btn-retro-primary text-sm px-6 py-2">
                Go to Dashboard
                <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        )}

        {/* Form */}
        {!isTxSuccess && !loadingProfile && (
          <form onSubmit={handleSubmit}>
            <div className="card-retro p-8 space-y-6">
              {/* Eligibility summary bar */}
              {profile && (
                <div
                  className="rounded-xl p-4 flex flex-wrap gap-4 items-center"
                  style={{ backgroundColor: '#f0f9ff', border: '2px solid #00AECC' }}
                >
                  <div>
                    <div className="font-sticker text-xs" style={{ color: '#5a6178' }}>MAX CAP</div>
                    <div className="font-heading text-lg" style={{ color: '#1A2340' }}>
                      {formatETH(maxCapWei, 4)} ETH
                    </div>
                  </div>
                  <div>
                    <div className="font-sticker text-xs" style={{ color: '#5a6178' }}>STAKE</div>
                    <div className="font-heading text-lg" style={{ color: '#1A2340' }}>
                      {stakePercent}%
                    </div>
                  </div>
                  <div>
                    <div className="font-sticker text-xs" style={{ color: '#5a6178' }}>RISK BAND</div>
                    <div className="font-heading text-lg capitalize" style={{ color: '#1A2340' }}>
                      {riskBand}
                    </div>
                  </div>
                </div>
              )}

              {/* Loan amount */}
              <div>
                <label className="font-heading text-lg block mb-2" style={{ color: '#1A2340' }}>
                  Loan Amount (ETH)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  max={maxCapETH || undefined}
                  value={amountETH}
                  onChange={(e) => setAmountETH(e.target.value)}
                  placeholder={`Max: ${maxCapETH.toFixed(4)} ETH`}
                  className="w-full font-body text-base rounded-xl px-4 py-3 outline-none focus:ring-2"
                  style={{
                    border: '2px solid #1A2340',
                    backgroundColor: 'white',
                    color: '#1A2340',
                  }}
                />
                {amountNum > 0 && ethPrice > 0 && (
                  <p className="font-body text-sm mt-1" style={{ color: '#5a6178' }}>
                    ≈ {formatINR(amountINR)}
                  </p>
                )}
              </div>

              {/* Tenure */}
              <div>
                <label className="font-heading text-lg block mb-2" style={{ color: '#1A2340' }}>
                  Tenure (Months)
                </label>
                <div className="flex gap-2 flex-wrap items-center">
                  {TENURE_OPTIONS.map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setTenure(t)}
                      className="btn-retro text-sm px-4 py-2"
                      style={{
                        backgroundColor: tenure === t ? '#00AECC' : 'white',
                        color: tenure === t ? 'white' : '#1A2340',
                      }}
                    >
                      {t}m
                    </button>
                  ))}

                  {/* Custom tenure input */}
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={TENURE_MIN}
                      max={TENURE_MAX}
                      placeholder="Custom"
                      value={TENURE_OPTIONS.includes(tenure) ? '' : tenure}
                      onChange={(e) => {
                        const v = parseInt(e.target.value)
                        if (!isNaN(v) && v >= TENURE_MIN && v <= TENURE_MAX) setTenure(v)
                      }}
                      className="font-heading text-sm rounded-xl px-3 py-2 w-24 outline-none focus:ring-2"
                      style={{
                        border: `2px solid ${!TENURE_OPTIONS.includes(tenure) ? '#00AECC' : '#1A2340'}`,
                        backgroundColor: !TENURE_OPTIONS.includes(tenure) ? '#e8f9fc' : 'white',
                        color: '#1A2340',
                        boxShadow: '2px 2px 0 #1A2340',
                      }}
                    />
                    <span className="font-heading text-sm" style={{ color: '#1A2340' }}>m</span>
                  </div>
                </div>
                <p className="font-body text-xs mt-1" style={{ color: '#5a6178' }}>
                  {TENURE_MIN}–{TENURE_MAX} months · selected: <strong>{tenure}m</strong>
                </p>
              </div>

              {/* Interest rate */}
              <div>
                <label className="font-heading text-lg block mb-2" style={{ color: '#1A2340' }}>
                  Interest Rate (% APR)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="20"
                  value={interestRate}
                  onChange={(e) => setInterestRate(e.target.value)}
                  placeholder="e.g. 12"
                  className="w-full font-body text-base rounded-xl px-4 py-3 outline-none focus:ring-2"
                  style={{ border: '2px solid #1A2340', backgroundColor: 'white', color: '#1A2340' }}
                />
                <div
                  className="mt-2 flex items-start gap-2 rounded-lg px-3 py-2"
                  style={{ backgroundColor: '#FEF9C3', border: '1px solid #F5C518' }}
                >
                  <Info size={14} className="mt-0.5 flex-shrink-0" style={{ color: '#92400E' }} />
                  <p className="font-body text-xs" style={{ color: '#92400E' }}>
                    Suggested range for{' '}
                    <span className="font-medium capitalize">{riskBand}</span> risk:{' '}
                    <span className="font-medium">{rateHint.label}</span>. Higher rates
                    attract lenders faster.
                  </p>
                </div>
                {interestNum > 0 && (
                  <p className="font-body text-xs mt-1" style={{ color: '#5a6178' }}>
                    = {interestBps} basis points on-chain
                  </p>
                )}
              </div>

              {/* Purpose */}
              <div>
                <label className="font-heading text-lg block mb-2" style={{ color: '#1A2340' }}>
                  Loan Purpose
                </label>
                <textarea
                  rows={3}
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value)}
                  placeholder="e.g. Medical expenses, small business inventory, school fees…"
                  className="w-full font-body text-base rounded-xl px-4 py-3 outline-none focus:ring-2 resize-none"
                  style={{ border: '2px solid #1A2340', backgroundColor: 'white', color: '#1A2340' }}
                />
              </div>

              {/* Stake preview */}
              {amountNum > 0 && (
                <div
                  className="rounded-xl p-4 space-y-2"
                  style={{ backgroundColor: '#f0fff4', border: '2px solid #7AC943' }}
                >
                  <h3 className="font-heading text-lg" style={{ color: '#1A2340' }}>
                    TRANSACTION PREVIEW
                  </h3>
                  <div className="flex justify-between font-body text-sm">
                    <span style={{ color: '#5a6178' }}>Loan Amount</span>
                    <span style={{ color: '#1A2340' }}>
                      {amountNum.toFixed(4)} ETH {ethPrice > 0 && `(≈ ${formatINR(amountINR)})`}
                    </span>
                  </div>
                  <div className="flex justify-between font-body text-sm">
                    <span style={{ color: '#5a6178' }}>
                      Stake Lock ({stakePercent}% of loan)
                    </span>
                    <span style={{ color: '#F0714A' }}>
                      {stakeETH.toFixed(6)} ETH {ethPrice > 0 && `(≈ ${formatINR(stakeINR)})`}
                    </span>
                  </div>
                  <div
                    className="flex justify-between font-heading text-base pt-2 border-t"
                    style={{ borderColor: '#7AC943' }}
                  >
                    <span style={{ color: '#1A2340' }}>Your msg.value (stake only)</span>
                    <span style={{ color: '#7AC943' }}>{stakeETH.toFixed(6)} ETH</span>
                  </div>
                  <p className="font-body text-xs" style={{ color: '#5a6178' }}>
                    You lock the stake; lenders send the loan principal when they fund.
                  </p>
                </div>
              )}

              {/* Form error */}
              {formError && (
                <div
                  className="flex items-center gap-2 rounded-xl px-4 py-3"
                  style={{ backgroundColor: '#FEF2F2', border: '2px solid #F0714A' }}
                >
                  <AlertTriangle size={16} color="#F0714A" />
                  <p className="font-body text-sm" style={{ color: '#F0714A' }}>
                    {formError}
                  </p>
                </div>
              )}

              {/* Write contract error */}
              {writeError && (
                <div
                  className="flex items-start gap-2 rounded-xl px-4 py-3"
                  style={{ backgroundColor: '#FEF2F2', border: '2px solid #F0714A' }}
                >
                  <AlertTriangle size={16} color="#F0714A" className="mt-0.5 flex-shrink-0" />
                  <p className="font-body text-sm" style={{ color: '#F0714A' }}>
                    {writeError.message?.slice(0, 200) ?? 'Transaction failed'}
                  </p>
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={isPending}
                className="btn-retro btn-retro-primary w-full text-lg py-4 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isPending ? (
                  <>
                    <Loader2 size={20} className="animate-spin" />
                    {isWritePending ? 'Confirm in Wallet…' : 'Confirming on Chain…'}
                  </>
                ) : (
                  <>
                    Submit Loan Request
                    <ArrowRight size={20} />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
