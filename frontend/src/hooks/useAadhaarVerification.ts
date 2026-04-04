'use client'

import { useState, useCallback } from 'react'
import { useAnonAadhaar, processAadhaarArgs } from '@anon-aadhaar/react'

// Fixed app-specific nullifier seed — must stay constant so the same Aadhaar
// always maps to the same on-chain nullifier across sessions.
const NULLIFIER_SEED = BigInt('79230278368')

export function useAadhaarVerification() {
  const [anonAadhaar, startReq] = useAnonAadhaar()
  const [qrError, setQrError] = useState<string | null>(null)
  const [demoVerified, setDemoVerified] = useState(false)

  const isTestMode = process.env.NEXT_PUBLIC_AADHAAR_TEST_MODE === 'true'

  // True when the user has a valid ZK proof OR has used the demo bypass
  const isVerified = anonAadhaar.status === 'logged-in' || demoVerified

  // Called by both AadhaarFileUpload and AadhaarCameraScanner with the raw
  // decoded QR string. We call processAadhaarArgs directly so we never go
  // through Anon Aadhaar's internal jsQR image re-decode step.
  const handleQrDetected = useCallback(async (qrData: string) => {
    setQrError(null)
    try {
      const args = await processAadhaarArgs(
        qrData,
        isTestMode,
        NULLIFIER_SEED,
        [],        // fieldsToReveal — empty = maximum privacy
        undefined, // signal
      )
      startReq({ type: 'login', args })
    } catch (e) {
      const raw = (e instanceof Error ? (e.message ?? '') : String(e ?? '')).toLowerCase()

      let userMsg: string
      if (raw.includes('assert') || raw.includes('rsa') || raw.includes('signature') || raw.includes('generating the proof')) {
        userMsg =
          'ZK proof failed — the QR signature did not pass circuit verification. ' +
          'The test QR from the Anon Aadhaar docs page expires quickly. ' +
          'Please refresh that page, take a fresh screenshot, and upload it immediately.'
      } else if (raw.includes('certificate') || raw.includes('no certificate')) {
        userMsg =
          'Certificate not found — Anon Aadhaar could not verify the signature on this QR. ' +
          'If using a real Aadhaar, make sure you use mAadhaar → Share Aadhaar → Share QR. ' +
          'For demo/test, use the QR from documentation.anon-aadhaar.pse.dev/docs/generate-qr'
      } else if (raw.includes('test') || raw.includes('mode')) {
        userMsg =
          'QR mode mismatch: the app is in test mode but a real Aadhaar QR was scanned ' +
          '(or vice versa). Check NEXT_PUBLIC_AADHAAR_TEST_MODE in .env.local.'
      } else if (raw.includes('length') || raw.length === 0) {
        userMsg =
          'This does not look like an Aadhaar Secure QR. ' +
          'Make sure you are scanning the QR from mAadhaar → Share QR, not a regular QR or barcode.'
      } else {
        userMsg = `Aadhaar processing failed: ${raw || 'unknown error'}`
      }

      setQrError(userMsg)
    }
  }, [isTestMode, startReq])

  return {
    /** Raw Anon Aadhaar state (status, pcd, etc.) */
    anonAadhaar,
    /** True once the user has a valid proof (real or demo) */
    isVerified,
    /** True when NEXT_PUBLIC_AADHAAR_TEST_MODE=true */
    isTestMode,
    /** Non-null when QR processing failed — show this to the user */
    qrError,
    /** Clear any previous QR error (e.g. when opening the camera) */
    clearQrError: () => setQrError(null),
    /** Pass to AadhaarFileUpload and AadhaarCameraScanner */
    handleQrDetected,
    /** Demo-only bypass — only meaningful when isTestMode=true */
    setDemoVerified,
    demoVerified,
  }
}
