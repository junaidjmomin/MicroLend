'use client'

import { use, useEffect, useState } from 'react'
import Link from 'next/link'
import { useAccount, useSwitchChain, useWaitForTransactionReceipt, useWriteContract } from 'wagmi'
import { sepolia } from 'wagmi/chains'
import { AlertCircle, ArrowLeft, CheckCircle, ExternalLink, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { getETHPrice } from '@/lib/api'
import {
  MICROLEND_ABI,
  MICROLEND_ADDRESS,
  bpsToPercent,
  formatETH,
  formatINR,
  getOnchainBorrowerProfile,
  getOnchainLoanRequest,
  suggestedInterestRange,
} from '@/lib/contracts'
import { RiskBadge } from '@/components/ui/RiskBadge'
import { TierBadge } from '@/components/ui/TierBadge'

interface LoanDetail {
  requestId: number
  borrowerAddress: `0x${string}`
  amountWei: bigint
  tenureMonths: number
  interestRateBps: number
  purpose: string
  stakeAmountWei: bigint
  riskBand: string
  creditTier: number
  completedLoans: number
  defaults: number
  stakePercent: number
  suggestedInterestMin: number
  suggestedInterestMax: number
  isActive: boolean
}

interface EMIRow {
  month: number
  principal: number
  interest: number
  total: number
  balance: number
}

function truncateAddress(addr: string) {
  return addr ? `${addr.slice(0, 6)}...${addr.slice(-4)}` : ''
}

function calcEMISchedule(amountWei: bigint, tenureMonths: number, rateBps: number): EMIRow[] {
  const principal = Number(amountWei) / 1e18
  const monthlyRate = rateBps / 100 / 12 / 100
  const rows: EMIRow[] = []
  let balance = principal

  const emi = monthlyRate === 0
    ? principal / tenureMonths
    : principal * monthlyRate * Math.pow(1 + monthlyRate, tenureMonths) /
      (Math.pow(1 + monthlyRate, tenureMonths) - 1)

  for (let month = 1; month <= tenureMonths; month++) {
    const interestPart = balance * monthlyRate
    const principalPart = emi - interestPart
    balance = Math.max(0, balance - principalPart)

    rows.push({
      month,
      principal: Number(principalPart.toFixed(8)),
      interest: Number(interestPart.toFixed(8)),
      total: Number(emi.toFixed(8)),
      balance: Number(balance.toFixed(8)),
    })
  }

  return rows
}

export default function FundLoanPage({ params }: { params: Promise<{ loanId: string }> }) {
  const { loanId } = use(params)
  const numericLoanId = Number(loanId)
  const { isConnected, chainId } = useAccount()
  const { switchChain, isPending: isSwitchingChain, error: switchChainError } = useSwitchChain()

  const [loan, setLoan] = useState<LoanDetail | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [ethPriceINR, setEthPriceINR] = useState<number>(0)

  const { writeContract, data: txHash, isPending: isTxPending, error: writeError } = useWriteContract()
  const { isLoading: isConfirming, isSuccess: isFunded } = useWaitForTransactionReceipt({
    hash: txHash,
  })

  useEffect(() => {
    const fetchData = async () => {
      if (!Number.isFinite(numericLoanId)) {
        setError('Invalid loan id.')
        setLoading(false)
        return
      }

      setLoading(true)
      setError(null)

      try {
        const [loanRequest, priceRes] = await Promise.all([
          getOnchainLoanRequest(numericLoanId),
          getETHPrice(),
        ])

        if (!loanRequest) {
          setError('This loan request could not be found on Sepolia.')
          setLoading(false)
          return
        }

        const borrowerProfile = await getOnchainBorrowerProfile(loanRequest.borrowerAddress)
        const interestRange = suggestedInterestRange(borrowerProfile.riskBand)

        setLoan({
          requestId: loanRequest.requestId,
          borrowerAddress: loanRequest.borrowerAddress,
          amountWei: loanRequest.amountWei,
          tenureMonths: loanRequest.tenureMonths,
          interestRateBps: loanRequest.interestRateBps,
          purpose: loanRequest.purpose,
          stakeAmountWei: loanRequest.stakeAmountWei,
          riskBand: borrowerProfile.riskBand,
          creditTier: borrowerProfile.creditTier,
          completedLoans: borrowerProfile.completedLoans,
          defaults: borrowerProfile.defaults,
          stakePercent: borrowerProfile.stakePercent,
          suggestedInterestMin: interestRange.min,
          suggestedInterestMax: interestRange.max,
          isActive: loanRequest.isActive,
        })
        setEthPriceINR(priceRes.data?.ethPriceINR ?? 0)
      } catch {
        setError('Failed to load loan details.')
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [numericLoanId])

  const handleFund = async () => {
    if (!loan) return

    if (chainId !== sepolia.id) {
      try {
        await switchChain({ chainId: sepolia.id })
      } catch (e) {
        console.error('Failed to switch chain:', e)
        return
      }
    }

    writeContract({
      chainId: sepolia.id,
      address: MICROLEND_ADDRESS,
      abi: MICROLEND_ABI,
      functionName: 'fundLoan',
      args: [BigInt(loan.requestId)],
      value: loan.amountWei,
    })
  }

  if (loading) {
    return (
      <main className="min-h-screen bg-[#FAFAF5] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="w-12 h-12 animate-spin text-[#00AECC]" />
          <p className="font-heading text-[#1A2340]/60">Loading loan details...</p>
        </div>
      </main>
    )
  }

  if (error || !loan) {
    return (
      <main className="min-h-screen bg-[#FAFAF5] flex items-center justify-center p-6">
        <div className="card-retro p-8 text-center max-w-md w-full">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="font-display text-3xl text-[#1A2340] mb-2">Loan Not Found</h2>
          <p className="font-heading text-[#1A2340]/60 mb-6">
            {error ?? 'This loan request could not be loaded.'}
          </p>
          <Link href="/lend" className="btn-retro btn-retro-primary font-heading inline-block px-6 py-3">
            Back to Marketplace
          </Link>
        </div>
      </main>
    )
  }

  const amountETH = formatETH(loan.amountWei, 6)
  const amountINR = formatINR((Number(loan.amountWei) / 1e18) * ethPriceINR)
  const stakeETH = formatETH(loan.stakeAmountWei, 6)
  const interestPct = bpsToPercent(loan.interestRateBps)
  const borrowerRate = (loan.interestRateBps / 100).toFixed(1)
  const emiSchedule = calcEMISchedule(loan.amountWei, loan.tenureMonths, loan.interestRateBps)
  const totalRepayment = emiSchedule.reduce((acc, row) => acc + row.total, 0)
  const totalInterest = totalRepayment - Number(loan.amountWei) / 1e18
  const withinRange =
    Number(borrowerRate) >= loan.suggestedInterestMin &&
    Number(borrowerRate) <= loan.suggestedInterestMax
  const previewRows = emiSchedule.slice(0, Math.min(5, emiSchedule.length))

  if (isFunded && txHash) {
    return (
      <main className="min-h-screen bg-[#FAFAF5] flex items-center justify-center p-6">
        <div className="card-retro p-8 text-center max-w-md w-full bg-[#7AC943]">
          <CheckCircle className="w-16 h-16 text-white mx-auto mb-4" />
          <h2 className="font-display text-4xl text-white mb-3">LOAN FUNDED!</h2>
          <p className="font-heading text-white/90 mb-2">
            You successfully funded {amountETH} ETH to this borrower.
          </p>
          <p className="font-sticker text-white/70 text-xs mb-6 break-all">Tx: {txHash}</p>
          <div className="flex flex-col gap-3">
            <a
              href={`https://sepolia.etherscan.io/tx/${txHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-retro bg-white text-[#1A2340] font-heading flex items-center justify-center gap-2 py-3 px-6"
            >
              View on Etherscan <ExternalLink className="w-4 h-4" />
            </a>
            <Link href="/lend" className="btn-retro btn-retro-secondary font-heading py-3 px-6 text-white border-white">
              Back to Marketplace
            </Link>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#FAFAF5] py-12 px-4">
      <div className="max-w-4xl mx-auto">
        <Link
          href="/lend"
          className="inline-flex items-center gap-1 font-heading text-[#1A2340]/60 hover:text-[#1A2340] mb-6 text-sm"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Marketplace
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="card-retro p-6">
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <p className="font-sticker text-xs text-[#1A2340]/50 mb-1">
                    LOAN REQUEST #{loan.requestId}
                  </p>
                  <h1 className="font-display text-4xl text-[#1A2340]">{amountETH} ETH</h1>
                  <p className="font-heading text-[#1A2340]/60 text-sm">≈ {amountINR}</p>
                </div>
                <div className="flex flex-col gap-2 items-end">
                  <RiskBadge band={loan.riskBand} />
                  <TierBadge tier={loan.creditTier} />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="bg-[#FAFAF5] border-2 border-[#1A2340]/10 rounded-xl p-3">
                  <p className="font-sticker text-[10px] text-[#1A2340]/50">INTEREST RATE</p>
                  <p className="font-heading font-bold text-[#1A2340]">{interestPct}</p>
                </div>
                <div className="bg-[#FAFAF5] border-2 border-[#1A2340]/10 rounded-xl p-3">
                  <p className="font-sticker text-[10px] text-[#1A2340]/50">TENURE</p>
                  <p className="font-heading font-bold text-[#1A2340]">{loan.tenureMonths} months</p>
                </div>
                <div className="bg-[#FAFAF5] border-2 border-[#1A2340]/10 rounded-xl p-3">
                  <p className="font-sticker text-[10px] text-[#1A2340]/50">STAKE LOCKED</p>
                  <p className="font-heading font-bold text-[#7AC943]">{stakeETH} ETH</p>
                </div>
              </div>

              {loan.purpose.trim() && (
                <div className="mt-4 border-l-4 border-[#00AECC] bg-[#00AECC]/10 rounded-r-xl p-4">
                  <p className="font-sticker text-xs text-[#1A2340]/60 mb-1">PURPOSE</p>
                  <p className="font-heading text-[#1A2340] italic">
                    &quot;{loan.purpose}&quot;
                  </p>
                </div>
              )}
            </div>

            <div className="card-retro p-6">
              <h2 className="font-display text-2xl text-[#1A2340] mb-4">Borrower Profile</h2>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-full bg-[#00AECC] border-3 border-[#1A2340] flex items-center justify-center font-display text-white text-lg">
                  {loan.borrowerAddress.slice(2, 4).toUpperCase()}
                </div>
                <div>
                  <p className="font-heading font-semibold text-[#1A2340]">
                    {truncateAddress(loan.borrowerAddress)}
                  </p>
                  <TierBadge tier={loan.creditTier} />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="bg-green-50 border-2 border-green-200 rounded-xl p-3 text-center">
                  <p className="font-display text-3xl text-green-700">{loan.completedLoans}</p>
                  <p className="font-sticker text-[10px] text-green-600">COMPLETED</p>
                </div>
                <div className="bg-red-50 border-2 border-red-200 rounded-xl p-3 text-center">
                  <p className="font-display text-3xl text-red-700">{loan.defaults}</p>
                  <p className="font-sticker text-[10px] text-red-600">DEFAULTS</p>
                </div>
                <div className="bg-[#F5C518]/20 border-2 border-[#F5C518] rounded-xl p-3 text-center">
                  <p className="font-display text-3xl text-[#1A2340]">{loan.stakePercent}%</p>
                  <p className="font-sticker text-[10px] text-[#1A2340]/60">STAKE %</p>
                </div>
              </div>

              <div
                className={cn(
                  'mt-4 rounded-xl p-3 text-sm font-heading border-2',
                  withinRange
                    ? 'bg-green-50 border-green-300 text-green-800'
                    : 'bg-yellow-50 border-yellow-300 text-yellow-800'
                )}
              >
                <span className="font-sticker text-xs block mb-1">INTEREST RATE ASSESSMENT</span>
                System suggests {loan.suggestedInterestMin}-{loan.suggestedInterestMax}% and the borrower requests {borrowerRate}%.
                {withinRange ? ' This sits inside the suggested band.' : ' This sits outside the suggested band.'}
              </div>

              <div className="mt-4 border-l-4 border-[#F5C518] bg-[#F5C518]/10 rounded-r-xl p-3">
                <p className="font-sticker text-xs text-[#1A2340]/60 mb-1">RISK ASSESSMENT</p>
                <p className="font-heading text-[#1A2340] text-sm italic">
                  Risk band is derived from the borrower&apos;s on-chain stake requirement and repayment history.
                </p>
              </div>
            </div>

            <div className="card-retro p-6">
              <h2 className="font-display text-2xl text-[#1A2340] mb-4">
                EMI Schedule Preview
                {emiSchedule.length > 5 && (
                  <span className="text-sm font-heading font-normal text-[#1A2340]/50 ml-2">
                    (first 5 of {emiSchedule.length} months)
                  </span>
                )}
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b-2 border-[#1A2340]">
                      <th className="font-sticker text-[10px] text-[#1A2340]/60 text-left py-2 pr-3">MONTH</th>
                      <th className="font-sticker text-[10px] text-[#1A2340]/60 text-right py-2 pr-3">PRINCIPAL</th>
                      <th className="font-sticker text-[10px] text-[#1A2340]/60 text-right py-2 pr-3">INTEREST</th>
                      <th className="font-sticker text-[10px] text-[#1A2340]/60 text-right py-2 pr-3">EMI</th>
                      <th className="font-sticker text-[10px] text-[#1A2340]/60 text-right py-2">BALANCE</th>
                    </tr>
                  </thead>
                  <tbody>
                    {previewRows.map((row) => (
                      <tr key={row.month} className="border-b border-[#1A2340]/10 hover:bg-[#FAFAF5] transition-colors">
                        <td className="font-heading py-2 pr-3 text-[#1A2340]">Month {row.month}</td>
                        <td className="font-heading py-2 pr-3 text-right text-[#1A2340]">{row.principal.toFixed(6)}</td>
                        <td className="font-heading py-2 pr-3 text-right text-[#F0714A]">{row.interest.toFixed(6)}</td>
                        <td className="font-heading py-2 pr-3 text-right font-bold text-[#1A2340]">{row.total.toFixed(6)}</td>
                        <td className="font-heading py-2 text-right text-[#1A2340]/60">{row.balance.toFixed(6)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="font-sticker text-xs text-[#1A2340]/50 mt-2 text-right">All amounts in ETH</p>
            </div>
          </div>

          <div className="lg:col-span-1">
            <div className="card-retro p-6 sticky top-6">
              <h2 className="font-display text-2xl text-[#1A2340] mb-4">Fund This Loan</h2>

              <div className="bg-[#F5C518] border-2 border-[#1A2340] rounded-xl p-4 mb-4 text-center">
                <p className="font-sticker text-xs text-[#1A2340]/70 mb-1">YOU SEND EXACTLY</p>
                <p className="font-display text-3xl text-[#1A2340]">{amountETH} ETH</p>
                <p className="font-heading text-[#1A2340]/60 text-sm">≈ {amountINR}</p>
              </div>

              <div className="bg-[#FAFAF5] border-2 border-[#1A2340]/10 rounded-xl p-4 mb-4">
                <p className="font-sticker text-xs text-[#1A2340]/50 mb-2">ESTIMATED RETURNS</p>
                <div className="space-y-1 text-sm font-heading">
                  <div className="flex justify-between">
                    <span className="text-[#1A2340]/60">Principal back</span>
                    <span className="font-semibold text-[#1A2340]">{amountETH} ETH</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[#1A2340]/60">Total interest</span>
                    <span className="font-semibold text-[#7AC943]">+{totalInterest.toFixed(6)} ETH</span>
                  </div>
                  <div className="flex justify-between border-t border-[#1A2340]/10 pt-1 mt-1">
                    <span className="font-semibold text-[#1A2340]">Total over {loan.tenureMonths}mo</span>
                    <span className="font-bold text-[#1A2340]">{totalRepayment.toFixed(6)} ETH</span>
                  </div>
                </div>
              </div>

              <div className="bg-[#00AECC]/10 border-2 border-[#00AECC] rounded-xl p-3 mb-5 text-xs font-heading text-[#1A2340]">
                Borrower has locked {stakeETH} ETH as collateral stake.
              </div>

              {!isConnected && (
                <div className="bg-yellow-50 border-2 border-yellow-300 rounded-xl p-3 mb-4 text-sm font-heading text-yellow-800">
                  Connect your wallet to fund this loan.
                </div>
              )}

              {isConnected && chainId !== sepolia.id && (
                <div className="bg-yellow-50 border-2 border-yellow-300 rounded-xl p-3 mb-4 text-sm font-heading text-yellow-800">
                  Your wallet is on the wrong network. Switch to Sepolia before funding this loan.
                </div>
              )}

              {(writeError || switchChainError) && (
                <div className="flex items-start gap-2 bg-red-50 border-2 border-red-300 rounded-xl p-3 mb-4 text-red-700 font-heading text-xs">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span>{(switchChainError?.message ?? writeError?.message ?? '').slice(0, 160)}</span>
                </div>
              )}

              {!isFunded && (
                <button
                  onClick={handleFund}
                  disabled={!isConnected || isTxPending || isConfirming || isSwitchingChain || !loan.isActive}
                  className="btn-retro btn-retro-accent w-full font-heading text-lg py-3 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSwitchingChain ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Switching to Sepolia...
                    </>
                  ) : isTxPending || isConfirming ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      {isTxPending ? 'Confirm in wallet...' : 'Confirming...'}
                    </>
                  ) : chainId !== sepolia.id ? (
                    'Switch to Sepolia'
                  ) : !loan.isActive ? (
                    'Loan No Longer Active'
                  ) : (
                    `Fund ${amountETH} ETH`
                  )}
                </button>
              )}

              {txHash && !isFunded && (
                <div className="mt-3 text-center">
                  <a
                    href={`https://sepolia.etherscan.io/tx/${txHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-sticker text-xs text-[#00AECC] hover:underline"
                  >
                    Track transaction <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              )}

              <p className="text-center font-sticker text-[10px] text-[#1A2340]/40 mt-4">
                Transactions on Sepolia testnet
              </p>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
