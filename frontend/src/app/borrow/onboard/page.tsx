'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
// useCallback is used for drag-drop handlers below
import { useAccount } from 'wagmi'
import { useAadhaarVerification } from '@/hooks/useAadhaarVerification'
import { Loader2, Upload, CheckCircle, AlertCircle, FileText, Camera } from 'lucide-react'
import Link from 'next/link'
import { cn } from '@/lib/utils'
import { AadhaarCameraScanner } from '@/components/AadhaarCameraScanner'
import { AadhaarFileUpload } from '@/components/AadhaarFileUpload'
import { uploadStatement } from '@/lib/api'
import { formatINR } from '@/lib/contracts'
import api from '@/lib/api'

interface AnalysisResult {
  risk_band: string
  max_loan_cap_inr: number
  monthly_repayment_capacity_inr: number
  stake_percent: number
  explanation: string
}

// Fixed app-specific nullifier seed (must stay constant so the same Aadhaar
// always maps to the same nullifier across sessions)
const NULLIFIER_SEED = BigInt('79230278368')

export default function OnboardPage() {
  const { address, isConnected } = useAccount()
  const {
    anonAadhaar,
    isVerified,
    isTestMode,
    qrError,
    clearQrError,
    handleQrDetected,
    setDemoVerified,
    demoVerified,
  } = useAadhaarVerification()

  // ── Hydration guard ───────────────────────────────────────────────────
  const [mounted, setMounted] = useState(false)
  useEffect(() => { setMounted(true) }, [])

  const [step, setStep] = useState<1 | 2>(1)
  const [file, setFile] = useState<File | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [showCamera, setShowCamera] = useState(false)
  const [loanAmountINR, setLoanAmountINR] = useState<string>('')
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isRegistering, setIsRegistering] = useState(false)
  const [registered, setRegistered] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Advance to step 2 once Aadhaar is verified
  useEffect(() => {
    if (isVerified && step === 1) setStep(2)
  }, [isVerified, step])

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(true)
  }, [])

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const dropped = e.dataTransfer.files[0]
    if (dropped && dropped.name.endsWith('.csv')) {
      setFile(dropped)
      setError(null)
    } else {
      setError('Please upload a CSV file.')
    }
  }, [])

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0]
    if (selected && selected.name.endsWith('.csv')) {
      setFile(selected)
      setError(null)
    } else if (selected) {
      setError('Please upload a CSV file.')
    }
  }

  const handleAnalyze = async () => {
    if (!file) { setError('Please select a CSV file.'); return }
    if (!address) { setError('Please connect your wallet first.'); return }
    if (!loanAmountINR || Number(loanAmountINR) <= 0) { setError('Please enter a requested loan amount.'); return }
    if (Number(loanAmountINR) > 50000) { setError('Maximum loan amount for first-time borrowers is ₹50,000.'); return }

    setIsAnalyzing(true)
    setError(null)
    setAnalysis(null)

    try {
      const res = await uploadStatement(file, address)
      // Backend returns { success, metrics, analysis, walletAddress }
      // The Groq result lives inside res.data.analysis
      setAnalysis(res.data.analysis ?? res.data)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to analyze statement. Please try again.'
      setError(message)
    } finally {
      setIsAnalyzing(false)
    }
  }

  const handleRegister = async () => {
    if (!address || !analysis) return
    setIsRegistering(true)
    setError(null)

    try {
      let identityHash = '0x0000000000000000000000000000000000000000000000000000000000000000'
      if (anonAadhaar.status === 'logged-in' && anonAadhaar.pcd) {
        // Derive a deterministic hash from the ZK proof for on-chain registration
        identityHash = '0x' + Array.from(
          new TextEncoder().encode(JSON.stringify(anonAadhaar.pcd)).slice(0, 32)
        ).map(b => b.toString(16).padStart(2, '0')).join('')
      }

      await api.post('/borrower/register', {
        walletAddress: address,
        identityHash,
      })

      setRegistered(true)
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Registration failed. Please try again.'
      setError(message)
    } finally {
      setIsRegistering(false)
    }
  }

  const riskBandStyle = (band: string) => {
    switch (band) {
      case 'low':      return 'bg-green-100 text-green-800 border-green-400'
      case 'moderate': return 'bg-yellow-100 text-yellow-800 border-yellow-400'
      case 'high':     return 'bg-red-100 text-red-800 border-red-400'
      default:         return 'bg-gray-100 text-gray-800 border-gray-400'
    }
  }

  // ── Pre-hydration skeleton ────────────────────────────────────────────
  if (!mounted) {
    return (
      <main className="min-h-screen bg-[#FAFAF5] flex items-center justify-center p-6">
        <Loader2 className="w-10 h-10 animate-spin text-[#1A2340]/40" />
      </main>
    )
  }

  // ── Not connected ─────────────────────────────────────────────────────
  if (!isConnected) {
    return (
      <main className="min-h-screen bg-[#FAFAF5] flex items-center justify-center p-6">
        <div className="card-retro p-8 text-center max-w-md w-full">
          <div className="text-5xl mb-4">🔌</div>
          <h2 className="font-display text-3xl text-[#1A2340] mb-3">Connect Your Wallet</h2>
          <p className="text-[#1A2340]/70">You need to connect your wallet to start onboarding.</p>
        </div>
      </main>
    )
  }

  if (registered) {
    return (
      <main className="min-h-screen bg-[#FAFAF5] flex items-center justify-center p-6">
        <div className="card-retro p-8 text-center max-w-md w-full bg-[#7AC943]">
          <div className="text-5xl mb-4">🎉</div>
          <h2 className="font-display text-3xl text-white mb-3">You&apos;re Registered!</h2>
          <p className="text-white/90 mb-6">Your identity is verified and profile is set up. Time to request your first loan!</p>
          <Link href="/borrow" className="btn-retro btn-retro-primary font-heading text-lg inline-block px-6 py-3">
            Go to Borrow →
          </Link>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#FAFAF5] py-12 px-4">
      <div className="max-w-2xl mx-auto">
        {/* Page title */}
        <div className="text-center mb-10">
          <h1 className="font-display text-5xl text-[#1A2340] mb-2 text-stroke">GET ONBOARDED</h1>
          <p className="text-[#1A2340]/60 font-heading">Complete two steps to start borrowing on MicroLend</p>
        </div>

        {/* Step indicator */}
        <div className="flex items-center justify-center mb-10 gap-0">
          {/* Step 1 */}
          <div className="flex flex-col items-center">
            <div className={cn(
              'w-10 h-10 rounded-full border-3 border-[#1A2340] flex items-center justify-center font-heading font-bold text-sm transition-colors',
              step >= 1 || isVerified ? 'bg-[#00AECC] text-white' : 'bg-white text-[#1A2340]'
            )}>
              {isVerified ? <CheckCircle className="w-5 h-5" /> : '1'}
            </div>
            <span className="font-sticker text-xs mt-1 text-[#1A2340]">Verify Identity</span>
          </div>

          {/* Connector line */}
          <div className={cn(
            'h-1 w-20 border-t-3 border-dashed border-[#1A2340] mx-2 mt-[-14px] transition-colors',
            isVerified ? 'border-[#00AECC]' : 'border-[#1A2340]/30'
          )} />

          {/* Step 2 */}
          <div className="flex flex-col items-center">
            <div className={cn(
              'w-10 h-10 rounded-full border-3 border-[#1A2340] flex items-center justify-center font-heading font-bold text-sm transition-colors',
              step === 2 ? 'bg-[#F5C518] text-[#1A2340]' : 'bg-white text-[#1A2340]/40'
            )}>
              2
            </div>
            <span className={cn('font-sticker text-xs mt-1', step === 2 ? 'text-[#1A2340]' : 'text-[#1A2340]/40')}>
              Upload Statement
            </span>
          </div>
        </div>

        {/* ── Step 1 card ──────────────────────────────────────────── */}
        <div className={cn('card-retro p-6 mb-6', step === 2 && isVerified ? 'opacity-70' : '')}>
          <div className="flex items-start justify-between mb-4">
            <h2 className="font-display text-3xl text-[#1A2340]">Verify Your Identity</h2>
            {isVerified ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-green-100 text-green-800 border-2 border-green-400 font-sticker text-sm">
                <CheckCircle className="w-4 h-4" /> Identity Verified ✓
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-100 text-gray-600 border-2 border-gray-300 font-sticker text-sm">
                Not Verified
              </span>
            )}
          </div>

          <p className="text-[#1A2340]/70 mb-6 font-heading">
            We use Anon Aadhaar to verify you are a unique real person without revealing your personal data.
            Your Aadhaar details stay private — we only receive a cryptographic proof.
          </p>

          {!isVerified && (
            <div className="space-y-4">
              {/* ── Step-by-step guide (test mode vs real mode) ───────── */}
              {isTestMode ? (
                <div className="bg-[#1A2340]/5 border-2 border-[#00AECC]/40 rounded-xl p-4 text-sm font-heading text-[#1A2340]/80 space-y-1">
                  <p className="font-semibold text-[#1A2340] mb-2">📋 How to get a test QR for demo:</p>
                  <p>1. Visit{' '}
                    <a
                      href="https://documentation.anon-aadhaar.pse.dev/docs/generate-qr"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline font-semibold"
                      style={{ color: '#00AECC' }}
                    >
                      Anon Aadhaar Test QR Generator ↗
                    </a>
                  </p>
                  <p>2. Take a <strong>screenshot</strong> of the QR code shown on the page</p>
                  <p>3. Upload that screenshot below — a real ZK proof will be generated</p>
                  <p className="text-xs text-[#1A2340]/50 pt-1">This QR is signed with the Anon Aadhaar test key, so it works with test mode enabled.</p>
                </div>
              ) : (
                <div className="bg-[#1A2340]/5 border-2 border-[#1A2340]/20 rounded-xl p-4 text-sm font-heading text-[#1A2340]/80 space-y-1">
                  <p className="font-semibold text-[#1A2340] mb-2">📋 How to get your Aadhaar QR:</p>
                  <p>1. Open <strong>mAadhaar</strong> app on your phone</p>
                  <p>2. Tap <strong>My Aadhaar → Share Aadhaar → Share QR</strong></p>
                  <p>3. Take a screenshot of the full-screen QR</p>
                  <p>4. Upload that screenshot below <em>(or scan with camera)</em></p>
                </div>
              )}

              {/* ZXing-powered image upload */}
              <AadhaarFileUpload onQrDetected={handleQrDetected} />

              {/* Divider */}
              <div className="flex items-center gap-3">
                <div className="flex-1 h-px bg-[#1A2340]/20" />
                <span className="font-sticker text-xs text-[#1A2340]/50">OR USE CAMERA</span>
                <div className="flex-1 h-px bg-[#1A2340]/20" />
              </div>

              {/* Camera scan option */}
              <button
                onClick={() => { setShowCamera(true); clearQrError() }}
                className="btn-retro w-full flex items-center justify-center gap-2"
                style={{ backgroundColor: '#1A2340', color: '#F5C518', border: '2px solid #1A2340' }}
              >
                <Camera size={18} />
                Scan QR with Laptop Camera
              </button>
              <p className="text-center text-xs font-body text-[#1A2340]/50">
                {isTestMode
                  ? 'Or open the test QR page on your phone and scan it with your laptop camera'
                  : 'Hold your phone showing the mAadhaar QR in front of your laptop camera'}
              </p>

              {/* QR processing error (e.g. non-Aadhaar QR was scanned) */}
              {qrError && (
                <div className="flex items-center gap-2 bg-red-50 border-2 border-red-300 rounded-xl p-3 text-red-700 font-heading text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {qrError}
                </div>
              )}

              {/* Show spinner while Anon Aadhaar is generating the ZK proof (real mode only) */}
              {!isTestMode && anonAadhaar.status === 'logging-in' && (
                <div className="flex items-center justify-center gap-2 text-[#1A2340]/70 font-heading text-sm py-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Generating zero-knowledge proof… this may take 1–2 minutes
                </div>
              )}
            </div>
          )}

          {isVerified && (
            <div className="bg-green-50 border-2 border-green-300 rounded-xl p-4 text-center">
              <p className="font-heading text-green-800">
                ✓ Identity verified with zero-knowledge proof. Proceed to the next step.
              </p>
            </div>
          )}
        </div>

        {/* ── Step 2 card ──────────────────────────────────────────── */}
        <div className={cn('card-retro p-6', !isVerified ? 'opacity-50 pointer-events-none' : '')}>
          <h2 className="font-display text-3xl text-[#1A2340] mb-4">Upload Bank Statement</h2>
          <p className="text-[#1A2340]/70 mb-6 font-heading">
            Upload your last 3 months bank statement CSV. This helps us assess your loan eligibility.
            Your data is stored securely and only used for analysis.
          </p>

          {/* Drag-drop zone */}
          <div
            className={cn(
              'border-3 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors mb-5',
              isDragging
                ? 'border-[#00AECC] bg-[#00AECC]/10'
                : file
                  ? 'border-[#7AC943] bg-green-50'
                  : 'border-[#1A2340] bg-white hover:bg-[#FAFAF5]'
            )}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv"
              className="hidden"
              onChange={handleFileChange}
            />
            {file ? (
              <div className="flex flex-col items-center gap-2">
                <FileText className="w-10 h-10 text-[#7AC943]" />
                <p className="font-heading font-semibold text-[#1A2340]">{file.name}</p>
                <p className="text-sm text-[#1A2340]/60">Click to change file</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                <Upload className="w-10 h-10 text-[#1A2340]/40" />
                <p className="font-heading font-semibold text-[#1A2340]">Drop your CSV here or click to browse</p>
                <p className="text-sm text-[#1A2340]/50">Accepts .csv files only</p>
              </div>
            )}
          </div>

          {/* Loan amount input */}
          <div className="mb-5">
            <label className="font-heading font-semibold text-[#1A2340] block mb-2">
              Requested Loan Amount (INR)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 font-heading font-bold text-[#1A2340]">₹</span>
              <input
                type="number"
                min={1000}
                max={50000}
                value={loanAmountINR}
                onChange={e => setLoanAmountINR(e.target.value)}
                placeholder="e.g. 20000"
                className="w-full pl-8 pr-4 py-3 border-3 border-[#1A2340] rounded-xl font-heading text-[#1A2340] focus:outline-none focus:border-[#00AECC] bg-white"
              />
            </div>
            <p className="text-xs text-[#1A2340]/50 mt-1 font-heading">Maximum ₹50,000 for first-time borrowers</p>
          </div>

          {/* Error display */}
          {error && (
            <div className="flex items-center gap-2 bg-red-50 border-2 border-red-300 rounded-xl p-3 mb-4 text-red-700 font-heading text-sm">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {error}
            </div>
          )}

          {/* Analyze button */}
          {!analysis && (
            <button
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className="btn-retro btn-retro-primary w-full font-heading text-lg py-3 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {isAnalyzing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Analyzing with AI...
                </>
              ) : (
                'Analyze Statement'
              )}
            </button>
          )}

          {/* Analysis results */}
          {analysis && (
            <div className="mt-6 space-y-4">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="w-5 h-5 text-[#7AC943]" />
                <h3 className="font-display text-2xl text-[#1A2340]">Analysis Complete</h3>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {/* Risk band */}
                <div className="bg-[#FAFAF5] border-2 border-[#1A2340] rounded-xl p-3">
                  <p className="font-sticker text-xs text-[#1A2340]/60 mb-1">RISK BAND</p>
                  <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-sm font-semibold border-2 font-sticker', riskBandStyle(analysis.risk_band))}>
                    ● {analysis.risk_band.charAt(0).toUpperCase() + analysis.risk_band.slice(1)} Risk
                  </span>
                </div>

                {/* Max loan cap */}
                <div className="bg-[#FAFAF5] border-2 border-[#1A2340] rounded-xl p-3">
                  <p className="font-sticker text-xs text-[#1A2340]/60 mb-1">MAX LOAN CAP</p>
                  <p className="font-heading font-bold text-[#1A2340] text-lg">{formatINR(analysis.max_loan_cap_inr)}</p>
                </div>

                {/* Monthly repayment capacity */}
                <div className="bg-[#FAFAF5] border-2 border-[#1A2340] rounded-xl p-3">
                  <p className="font-sticker text-xs text-[#1A2340]/60 mb-1">MONTHLY CAPACITY</p>
                  <p className="font-heading font-bold text-[#1A2340] text-lg">{formatINR(analysis.monthly_repayment_capacity_inr)}</p>
                </div>

                {/* Stake required */}
                <div className="bg-[#F5C518] border-2 border-[#1A2340] rounded-xl p-3">
                  <p className="font-sticker text-xs text-[#1A2340]/60 mb-1">STAKE REQUIRED</p>
                  <p className="font-heading font-bold text-[#1A2340] text-lg">{analysis.stake_percent}%</p>
                </div>
              </div>

              {/* Explanation quote box */}
              <div className="border-l-4 border-[#00AECC] bg-[#00AECC]/10 rounded-r-xl p-4">
                <p className="font-heading text-[#1A2340] text-sm italic">&ldquo;{analysis.explanation}&rdquo;</p>
              </div>

              {/* Error from register */}
              {error && (
                <div className="flex items-center gap-2 bg-red-50 border-2 border-red-300 rounded-xl p-3 text-red-700 font-heading text-sm">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  {error}
                </div>
              )}

              {/* Confirm & Register button */}
              <button
                onClick={handleRegister}
                disabled={isRegistering}
                className="btn-retro btn-retro-primary w-full font-heading text-lg py-3 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isRegistering ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Registering...
                  </>
                ) : (
                  'Confirm & Register →'
                )}
              </button>

              <button
                onClick={() => { setAnalysis(null); setFile(null); setError(null) }}
                className="btn-retro btn-retro-secondary w-full font-heading text-base py-2"
              >
                Re-analyze
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Camera scanner modal — rendered outside the card so it can be full-screen */}
      {showCamera && (
        <AadhaarCameraScanner
          onQrDetected={(qr) => { setShowCamera(false); handleQrDetected(qr) }}
          onClose={() => setShowCamera(false)}
        />
      )}
    </main>
  )
}
