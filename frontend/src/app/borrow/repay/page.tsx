'use client'

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import Link from 'next/link'
import { useAccount, useWriteContract, useWaitForTransactionReceipt, useReadContract, useReadContracts } from 'wagmi'
import {
  Loader2,
  Wallet,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Clock,
  Coins,
  AlertOctagon,
  HandCoins,
  X,
  Info,
  History,
  CreditCard,
} from 'lucide-react'
import { getETHPrice } from '@/lib/api'
import {
  MICROLEND_ABI,
  MICROLEND_ADDRESS,
  formatINR,
  bpsToPercent,
} from '@/lib/contracts'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'

interface Loan {
  loanId: number
  borrower: string
  lender: string
  principal: string
  remainingPrincipal: string
  interestRateBps: number
  tenureMonths: number
  monthlyEMI: string
  totalRepaid: string
  nextDueDate: number
  startDate: number
  isActive: boolean
  isDefaulted: boolean
  installmentsPaid: number
  installmentsMissed: number
  stakeAmount: string
}

type RepayTab = 'active' | 'past'

function calculatePrincipalProgressETH(principalWei: string, remainingPrincipalWei: string) {
  const principalETH = Number(BigInt(principalWei)) / 1e18
  const remainingETH = Number(BigInt(remainingPrincipalWei)) / 1e18
  const repaidPrincipalETH = Math.max(0, principalETH - remainingETH)
  // Use floor for active loans so it only shows 100% when truly complete
  const rawPct = principalETH > 0 ? (repaidPrincipalETH / principalETH) * 100 : 0
  const progressPct = rawPct >= 99.99 ? 100 : Math.floor(rawPct)

  return { principalETH, remainingETH, repaidPrincipalETH, progressPct }
}

function useIsClient() {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )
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
          Connect your wallet to view your repayment dashboard.
        </p>
        <div className="sticker inline-block" style={{ backgroundColor: '#F5C518', color: '#1A2340' }}>
          Use the Connect button in the navbar
        </div>
      </div>
    </div>
  )
}

function StatusBadge({ loan }: { loan: Loan }) {
  if (loan.isDefaulted) {
    return (
      <span className="sticker text-xs" style={{ backgroundColor: '#F0714A', color: 'white' }}>
        Defaulted
      </span>
    )
  }
  if (!loan.isActive) {
    return (
      <span className="sticker text-xs" style={{ backgroundColor: '#7AC943', color: 'white' }}>
        Completed
      </span>
    )
  }
  return (
    <span className="sticker text-xs" style={{ backgroundColor: '#00AECC', color: 'white' }}>
      Active
    </span>
  )
}

function DueDateWarning({ nextDueDate }: { nextDueDate: number }) {
  const [currentTimestamp] = useState(() => Math.floor(Date.now() / 1000))
  const daysLeft = Math.floor((nextDueDate - currentTimestamp) / 86400)
  if (daysLeft > 3 || daysLeft < 0) return null
  return (
    <div
      className="flex items-center gap-2 rounded-lg px-3 py-2 mt-3"
      style={{ backgroundColor: '#FEF9C3', border: '1px solid #F5C518' }}
    >
      <AlertOctagon size={14} style={{ color: '#92400E' }} />
      <p className="font-body text-xs" style={{ color: '#92400E' }}>
        {daysLeft <= 0 ? 'EMI overdue!' : `EMI due in ${daysLeft} day${daysLeft === 1 ? '' : 's'}!`}
      </p>
    </div>
  )
}

function LumpSumDialog({
  loan,
  ethPrice,
  open,
  onClose,
}: {
  loan: Loan
  ethPrice: number
  open: boolean
  onClose: () => void
}) {
  const [amount, setAmount] = useState('')
  const [txError, setTxError] = useState<string | null>(null)

  const {
    writeContract,
    data: txHash,
    isPending: isWritePending,
    error: writeError,
    reset,
  } = useWriteContract()

  const { isLoading: isTxLoading, isSuccess: isTxSuccess } = useWaitForTransactionReceipt({ hash: txHash })

  const isPending = isWritePending || isTxLoading
  const amountNum = parseFloat(amount) || 0
  const amountWei = amountNum > 0 ? BigInt(Math.floor(amountNum * 1e18)) : 0n
  const amountINR = amountNum * ethPrice
  const remainingETH = Number(BigInt(loan.remainingPrincipal)) / 1e18

  const handleClose = () => {
    setAmount('')
    setTxError(null)
    reset()
    onClose()
  }

  const handleSubmit = () => {
    setTxError(null)
    if (!amountNum || amountNum <= 0) {
      setTxError('Enter a valid amount.')
      return
    }
    // Allow slightly more than remainingPrincipal to cover interest portion
    const maxPayment = remainingETH * 1.2
    if (amountNum > maxPayment) {
      setTxError(`Amount too high. Remaining principal is ${remainingETH.toFixed(6)} ETH (+ interest).`)
      return
    }
    writeContract({
      address: MICROLEND_ADDRESS,
      abi: MICROLEND_ABI,
      functionName: 'repayLumpSum',
      args: [BigInt(loan.loanId)],
      value: amountWei,
    })
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) handleClose() }}>
      <DialogContent
        className="card-retro max-w-md w-full p-0 gap-0"
        style={{ border: '3px solid #1A2340', boxShadow: '8px 8px 0 #1A2340' }}
      >
        <div className="p-6">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <DialogTitle className="font-heading text-2xl" style={{ color: '#1A2340' }}>
                LUMP SUM REPAYMENT
              </DialogTitle>
              <button onClick={handleClose} className="hover:opacity-60 transition-opacity">
                <X size={20} color="#1A2340" />
              </button>
            </div>
          </DialogHeader>

          <p className="font-body text-sm mt-2 mb-5" style={{ color: '#5a6178' }}>
            Loan #{loan.loanId} — Remaining:{' '}
            <strong>{remainingETH.toFixed(6)} ETH</strong>
          </p>

          {isTxSuccess ? (
            <div className="text-center py-4">
              <CheckCircle2 size={48} className="mx-auto mb-3" color="#7AC943" />
              <p className="font-heading text-2xl mb-2" style={{ color: '#1A2340' }}>
                PAYMENT SENT!
              </p>
              <a
                href={`https://sepolia.etherscan.io/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-retro btn-retro-secondary text-sm px-6 py-2 mt-2 inline-flex"
              >
                View on Etherscan <ExternalLink size={14} />
              </a>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="font-heading text-base block mb-2" style={{ color: '#1A2340' }}>
                  Amount (ETH)
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={`Max: ${remainingETH.toFixed(6)} ETH`}
                  className="w-full font-body text-base rounded-xl px-4 py-3 outline-none"
                  style={{ border: '2px solid #1A2340', backgroundColor: 'white', color: '#1A2340' }}
                />
                {amountNum > 0 && ethPrice > 0 && (
                  <p className="font-body text-xs mt-1" style={{ color: '#5a6178' }}>
                    ≈ {formatINR(amountINR)}
                  </p>
                )}
              </div>

              {(txError || writeError) && (
                <div
                  className="flex items-start gap-2 rounded-lg px-3 py-2"
                  style={{ backgroundColor: '#FEF2F2', border: '1px solid #F0714A' }}
                >
                  <AlertTriangle size={14} color="#F0714A" className="mt-0.5 flex-shrink-0" />
                  <p className="font-body text-xs" style={{ color: '#F0714A' }}>
                    {txError ?? writeError?.message?.slice(0, 150)}
                  </p>
                </div>
              )}

              <button
                onClick={handleSubmit}
                disabled={isPending}
                className="btn-retro btn-retro-primary w-full py-3 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isPending ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    {isWritePending ? 'Confirm in Wallet…' : 'Confirming…'}
                  </>
                ) : (
                  <>
                    Pay {amountNum > 0 ? `${amountNum.toFixed(4)} ETH` : 'Lump Sum'}
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}

function LoanCard({
  loan,
  ethPrice,
}: {
  loan: Loan
  ethPrice: number
}) {
  const [lumpSumOpen, setLumpSumOpen] = useState(false)
  const [emiTxHash, setEmiTxHash] = useState<`0x${string}` | undefined>()

  const {
    writeContract: writeEMI,
    data: emiHash,
    isPending: isEMIPending,
    error: emiError,
    reset: resetEMI,
  } = useWriteContract()

  const { isLoading: isEMILoading, isSuccess: isEMISuccess } = useWaitForTransactionReceipt({
    hash: emiHash,
  })

  useEffect(() => {
    if (emiHash) setEmiTxHash(emiHash)
  }, [emiHash])

  const emiETH = Number(BigInt(loan.monthlyEMI)) / 1e18
  const emiINR = emiETH * ethPrice
  const { principalETH, remainingETH, repaidPrincipalETH, progressPct } = calculatePrincipalProgressETH(
    loan.principal,
    loan.remainingPrincipal,
  )
  const principalINR = principalETH * ethPrice
  const stakeETH = Number(BigInt(loan.stakeAmount)) / 1e18

  // Detect dust: remaining principal is less than a normal EMI, use lump sum to clear it
  const isDust = remainingETH > 0 && remainingETH < emiETH * 1.5
  // For dust payments, add a small buffer for interest portion so the contract fully zeroes out
  const dustPaymentWei = isDust
    ? BigInt(loan.remainingPrincipal) + (BigInt(loan.remainingPrincipal) * BigInt(loan.interestRateBps) / 10000n / 12n) + 1000n
    : 0n
  const dustPaymentETH = Number(dustPaymentWei) / 1e18

  const nextDueDateStr = loan.nextDueDate
    ? new Date(loan.nextDueDate * 1000).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : '—'

  const handlePayEMI = () => {
    resetEMI()
    if (isDust) {
      // Use lumpSum to clear remaining dust + interest in one go
      writeEMI({
        address: MICROLEND_ADDRESS,
        abi: MICROLEND_ABI,
        functionName: 'repayLumpSum',
        args: [BigInt(loan.loanId)],
        value: dustPaymentWei,
      })
    } else {
      writeEMI({
        address: MICROLEND_ADDRESS,
        abi: MICROLEND_ABI,
        functionName: 'repayEMI',
        args: [BigInt(loan.loanId)],
        value: BigInt(loan.monthlyEMI),
      })
    }
  }

  const isEMIBusy = isEMIPending || isEMILoading

  return (
    <div className="card-retro p-6">
      {/* Header row */}
      <div className="flex items-start justify-between gap-3 mb-4 flex-wrap">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="font-heading text-xl" style={{ color: '#1A2340' }}>
              Loan #{loan.loanId}
            </span>
            <StatusBadge loan={loan} />
          </div>
          <p className="font-body text-xs" style={{ color: '#5a6178' }}>
            Lender: {loan.lender.slice(0, 6)}…{loan.lender.slice(-4)}
          </p>
        </div>
        <div className="text-right">
          <div className="font-heading text-2xl" style={{ color: '#00AECC' }}>
            {principalETH.toFixed(4)} ETH
          </div>
          {ethPrice > 0 && (
            <div className="font-body text-xs" style={{ color: '#5a6178' }}>
              ≈ {formatINR(principalINR)}
            </div>
          )}
        </div>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <div>
          <div className="font-sticker text-xs" style={{ color: '#5a6178' }}>INTEREST</div>
          <div className="font-heading text-base" style={{ color: '#1A2340' }}>
            {bpsToPercent(loan.interestRateBps)}
          </div>
        </div>
        <div>
          <div className="font-sticker text-xs" style={{ color: '#5a6178' }}>TENURE</div>
          <div className="font-heading text-base" style={{ color: '#1A2340' }}>
            {loan.tenureMonths}m
          </div>
        </div>
        <div>
          <div className="font-sticker text-xs" style={{ color: '#5a6178' }}>MONTHLY EMI</div>
          <div className="font-heading text-base" style={{ color: '#1A2340' }}>
            {emiETH.toFixed(5)} ETH
          </div>
          {ethPrice > 0 && (
            <div className="font-body text-xs" style={{ color: '#5a6178' }}>
              ≈ {formatINR(emiINR)}
            </div>
          )}
        </div>
        <div>
          <div className="font-sticker text-xs" style={{ color: '#5a6178' }}>REMAINING</div>
          <div className="font-heading text-base" style={{ color: '#F0714A' }}>
            {remainingETH.toFixed(5)} ETH
          </div>
        </div>
      </div>

      {/* Progress bar */}
      <div className="mb-3">
        <div className="flex justify-between items-center mb-1">
          <span className="font-sticker text-xs" style={{ color: '#5a6178' }}>
            REPAYMENT PROGRESS
          </span>
          <span className="font-body text-xs" style={{ color: '#1A2340' }}>
            {loan.isActive ? repaidPrincipalETH.toFixed(5) : principalETH.toFixed(5)}/{principalETH.toFixed(5)} ETH principal repaid
          </span>
        </div>
        <div
          className="w-full h-4 rounded-full overflow-hidden"
          style={{ backgroundColor: '#e5e7eb', border: '2px solid #1A2340' }}
        >
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${progressPct}%`,
              backgroundColor: loan.isDefaulted ? '#F0714A' : '#7AC943',
            }}
          />
        </div>
        <div className="flex justify-between mt-1">
          <span className="font-body text-xs" style={{ color: '#5a6178' }}>0%</span>
          <span className="font-body text-xs font-medium" style={{ color: '#1A2340' }}>
            {progressPct}%
          </span>
          <span className="font-body text-xs" style={{ color: '#5a6178' }}>100%</span>
        </div>
      </div>

      {/* Due date + stake */}
      <div className="flex flex-wrap gap-4 mb-4">
        {loan.isActive ? (
          <div className="flex items-center gap-1.5">
            <Clock size={14} style={{ color: '#5a6178' }} />
            <span className="font-body text-sm" style={{ color: '#5a6178' }}>
              Next due: <strong style={{ color: '#1A2340' }}>{nextDueDateStr}</strong>
            </span>
          </div>
        ) : (
          <div className="flex items-center gap-1.5">
            <CheckCircle2 size={14} style={{ color: loan.isDefaulted ? '#F0714A' : '#7AC943' }} />
            <span className="font-body text-sm" style={{ color: '#5a6178' }}>
              {loan.isDefaulted ? 'Marked as defaulted' : 'Loan settled on-chain'}
            </span>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <Coins size={14} style={{ color: '#5a6178' }} />
          <span className="font-body text-sm" style={{ color: '#5a6178' }}>
            Stake locked: <strong style={{ color: '#1A2340' }}>{stakeETH.toFixed(5)} ETH</strong>
          </span>
        </div>
      </div>

      {/* Due date warning */}
      {loan.isActive && <DueDateWarning nextDueDate={loan.nextDueDate} />}

      {/* EMI success */}
      {isEMISuccess && emiTxHash && (
        <div
          className="flex items-center gap-2 rounded-lg px-3 py-2 mt-3"
          style={{ backgroundColor: '#f0fff4', border: '1px solid #7AC943' }}
        >
          <CheckCircle2 size={14} color="#7AC943" />
          <span className="font-body text-xs" style={{ color: '#15803D' }}>
            EMI paid!{' '}
            <a
              href={`https://sepolia.etherscan.io/tx/${emiTxHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="underline inline-flex items-center gap-1"
            >
              View tx <ExternalLink size={10} />
            </a>
          </span>
        </div>
      )}

      {/* EMI error */}
      {emiError && (
        <div
          className="flex items-start gap-2 rounded-lg px-3 py-2 mt-3"
          style={{ backgroundColor: '#FEF2F2', border: '1px solid #F0714A' }}
        >
          <AlertTriangle size={14} color="#F0714A" className="mt-0.5 flex-shrink-0" />
          <p className="font-body text-xs" style={{ color: '#F0714A' }}>
            {emiError.message?.slice(0, 150)}
          </p>
        </div>
      )}

      {!loan.isActive && !loan.isDefaulted && (
        <div
          className="flex items-center gap-2 rounded-lg px-3 py-2 mt-3"
          style={{ backgroundColor: '#f0fff4', border: '1px solid #7AC943' }}
        >
          <CheckCircle2 size={14} color="#7AC943" />
          <p className="font-body text-xs" style={{ color: '#15803D' }}>
            This loan is fully repaid and now lives in your Past Loans tab.
          </p>
        </div>
      )}

      {loan.isDefaulted && (
        <div
          className="flex items-center gap-2 rounded-lg px-3 py-2 mt-3"
          style={{ backgroundColor: '#FEF2F2', border: '1px solid #F0714A' }}
        >
          <AlertTriangle size={14} color="#F0714A" />
          <p className="font-body text-xs" style={{ color: '#B91C1C' }}>
            This loan has left active repayment after default processing on-chain.
          </p>
        </div>
      )}

      {/* Action buttons */}
      {loan.isActive && !loan.isDefaulted && (
        <div className="flex gap-3 mt-4 flex-wrap">
          <button
            onClick={handlePayEMI}
            disabled={isEMIBusy}
            className="btn-retro btn-retro-primary text-sm px-6 py-2 disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isEMIBusy ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                {isEMIPending ? 'Confirm…' : 'Confirming…'}
              </>
            ) : (
              <>
                <HandCoins size={14} />
                {isDust
                  ? `Pay Remaining (${dustPaymentETH.toFixed(6)} ETH)`
                  : `Pay EMI (${emiETH.toFixed(5)} ETH)`}
              </>
            )}
          </button>
          <button
            onClick={() => setLumpSumOpen(true)}
            className="btn-retro btn-retro-secondary text-sm px-6 py-2"
          >
            Pay Lump Sum
          </button>
        </div>
      )}

      <LumpSumDialog
        loan={loan}
        ethPrice={ethPrice}
        open={lumpSumOpen}
        onClose={() => setLumpSumOpen(false)}
      />
    </div>
  )
}

function BorrowerLoansSection({
  address,
  ethPrice,
  tab,
}: {
  address: string
  ethPrice: number
  tab: RepayTab
}) {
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
      args: [BigInt(i)] as const, // loanIds are 0-indexed (loanId = loanCount before increment)
    })),
    query: { enabled: loanCount > 0, refetchOnMount: 'always' },
  })

  const isLoading = countLoading || loansLoading

  const allLoans: Loan[] = useMemo(() => (loansRaw ?? []).flatMap((result, i) => {
    if (result.status !== 'success') return []
    const r = result.result as readonly [string, string, bigint, bigint, bigint, bigint, bigint, bigint, bigint, bigint, boolean, boolean, bigint, bigint, bigint]
    const [borrower, lender, principal, remainingPrincipal, interestRateBps, tenureMonths, monthlyEMI, totalRepaid, nextDueDate, startDate, isActive, isDefaulted, installmentsPaid, installmentsMissed, stakeAmount] = r

    // Filter to this wallet (active or defaulted — borrower can see their own)
    if (borrower.toLowerCase() !== address.toLowerCase()) return []
    // Skip zero-address loans
    if (borrower === '0x0000000000000000000000000000000000000000') return []

    return [{
      loanId: i,
      borrower,
      lender,
      principal: principal.toString(),
      remainingPrincipal: remainingPrincipal.toString(),
      interestRateBps: Number(interestRateBps),
      tenureMonths: Number(tenureMonths),
      monthlyEMI: monthlyEMI.toString(),
      totalRepaid: totalRepaid.toString(),
      nextDueDate: Number(nextDueDate),
      startDate: Number(startDate),
      isActive,
      isDefaulted,
      installmentsPaid: Number(installmentsPaid),
      installmentsMissed: Number(installmentsMissed),
      stakeAmount: stakeAmount.toString(),
    }]
  }), [loansRaw, address])

  const loans = tab === 'active'
    ? allLoans.filter((loan) => loan.isActive)
    : allLoans.filter((loan) => !loan.isActive)

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 size={40} className="animate-spin" style={{ color: '#00AECC' }} />
      </div>
    )
  }

  if (loans.length === 0) {
    const hasAnyLoans = allLoans.length > 0
    return (
      <div className="card-retro p-12 text-center">
        <div
          className="w-16 h-16 rounded-full flex items-center justify-center mx-auto mb-4"
          style={{ backgroundColor: '#F5C518', border: '3px solid #1A2340', boxShadow: '4px 4px 0 #1A2340' }}
        >
          {tab === 'active' ? <HandCoins size={28} color="#1A2340" /> : <History size={28} color="#1A2340" />}
        </div>
        <h2 className="font-heading text-3xl mb-2" style={{ color: '#1A2340' }}>
          {tab === 'active'
            ? (hasAnyLoans ? 'NO LOANS NEED PAYMENT' : 'NO ACTIVE LOANS')
            : 'NO PAST LOANS'}
        </h2>
        <p className="font-body text-base mb-6" style={{ color: '#5a6178' }}>
          {tab === 'active'
            ? (hasAnyLoans
              ? 'Your settled and defaulted loans live in the Past Loans tab.'
              : 'You don&apos;t have any funded loans to repay yet. Once a lender funds your request, it will appear here.')
            : 'Completed and defaulted loans will appear here once they leave active repayment.'}
        </p>
        {!hasAnyLoans && (
          <Link href="/borrow/request" className="btn-retro btn-retro-primary text-sm px-8 py-2">
            Create a Loan Request
            <ArrowRight size={14} />
          </Link>
        )}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      {loans.map((loan) => (
        <LoanCard key={loan.loanId} loan={loan} ethPrice={ethPrice} />
      ))}
    </div>
  )
}

export default function RepayPage() {
  const { address, isConnected } = useAccount()
  const mounted = useIsClient()
  const [ethPrice, setEthPrice] = useState<number>(0)
  const [tab, setTab] = useState<RepayTab>('active')

  useEffect(() => {
    if (!mounted) return
    getETHPrice().then((res) => {
      setEthPrice(res.data?.ethPriceINR ?? 0)
    }).catch(() => {})
  }, [mounted])

  if (!mounted) {
    return (
      <div className="pt-16 min-h-screen flex items-center justify-center" style={{ backgroundColor: '#FAFAF5' }}>
        <Loader2 size={40} className="animate-spin" style={{ color: '#00AECC' }} />
      </div>
    )
  }

  if (!isConnected || !address) return <ConnectPrompt />

  return (
    <div className="pt-16 min-h-screen" style={{ backgroundColor: '#FAFAF5' }}>
      <div className="max-w-4xl mx-auto px-6 py-10">
        {/* Back */}
        <Link
          href="/borrow"
          className="inline-flex items-center gap-2 font-body text-sm mb-6 hover:opacity-70 transition-opacity"
          style={{ color: '#1A2340' }}
        >
          <ArrowLeft size={16} />
          Back to Dashboard
        </Link>

        {/* Header */}
        <div className="flex items-start justify-between gap-4 mb-8 flex-wrap">
          <div>
            <span className="sticker inline-block mb-3" style={{ backgroundColor: '#00AECC', color: 'white' }}>
              Repayments
            </span>
            <h1 className="font-heading text-4xl md:text-5xl" style={{ color: '#1A2340' }}>
              REPAYMENT DASHBOARD
            </h1>
          </div>
        </div>

        {/* Info banner */}
        <div
          className="flex items-start gap-3 rounded-xl px-4 py-3 mb-6"
          style={{ backgroundColor: '#f0f9ff', border: '2px solid #00AECC' }}
        >
          <Info size={16} color="#00AECC" className="mt-0.5 flex-shrink-0" />
          <p className="font-body text-sm" style={{ color: '#1A2340' }}>
            Repaying on time improves your Credit Tier and unlocks higher loan caps in future rounds.
          </p>
        </div>

        <div className="flex gap-1 mb-6 p-1 rounded-xl w-fit" style={{ backgroundColor: '#e5e7eb', border: '2px solid #1A2340' }}>
          <button
            onClick={() => setTab('active')}
            className="flex items-center gap-2 px-5 py-2 rounded-lg font-sticker text-sm transition-all"
            style={{
              backgroundColor: tab === 'active' ? '#00AECC' : 'transparent',
              color: tab === 'active' ? 'white' : '#1A2340',
            }}
          >
            <CreditCard size={14} />
            Active Repayments
          </button>
          <button
            onClick={() => setTab('past')}
            className="flex items-center gap-2 px-5 py-2 rounded-lg font-sticker text-sm transition-all"
            style={{
              backgroundColor: tab === 'past' ? '#7AC943' : 'transparent',
              color: tab === 'past' ? 'white' : '#1A2340',
            }}
          >
            <History size={14} />
            Past Loans
          </button>
        </div>

        <BorrowerLoansSection address={address} ethPrice={ethPrice} tab={tab} />
      </div>
    </div>
  )
}
