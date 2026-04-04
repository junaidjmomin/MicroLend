'use client'

import { useRef, useEffect, useState, useCallback } from 'react'
import { Camera, X, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react'
import type { IScannerControls } from '@zxing/browser'

interface AadhaarCameraScannerProps {
  onCapture: (file: File) => void
  onClose: () => void
}

export function AadhaarCameraScanner({ onCapture, onClose }: AadhaarCameraScannerProps) {
  const videoRef    = useRef<HTMLVideoElement>(null)
  const captureRef  = useRef<HTMLCanvasElement>(null)
  // Store ZXing controls so we can call controls.stop() cleanly
  const controlsRef = useRef<IScannerControls | null>(null)
  const detectedRef = useRef(false)

  const [scanState, setScanState] = useState<'scanning' | 'detected' | 'error'>('scanning')
  const [errorMsg,  setErrorMsg]  = useState<string | null>(null)
  const [cameras,   setCameras]   = useState<MediaDeviceInfo[]>([])
  const [activeCam, setActiveCam] = useState<string | undefined>(undefined)

  // ── Capture full-res PNG from current video frame ─────────────────────
  const captureFrame = useCallback((): Promise<File | null> => {
    return new Promise(resolve => {
      const vid = videoRef.current
      const cap = captureRef.current
      if (!vid || !cap) return resolve(null)
      cap.width  = vid.videoWidth  || 1280
      cap.height = vid.videoHeight || 720
      const ctx = cap.getContext('2d')
      if (!ctx) return resolve(null)
      ctx.drawImage(vid, 0, 0, cap.width, cap.height)
      cap.toBlob(blob => {
        resolve(blob ? new File([blob], 'aadhaar-qr.png', { type: 'image/png' }) : null)
      }, 'image/png', 1.0)
    })
  }, [])

  // ── Start ZXing ────────────────────────────────────────────────────────
  const startScanner = useCallback(async (deviceId?: string) => {
    // Clean up any existing ZXing session first — MUST await stop
    if (controlsRef.current) {
      controlsRef.current.stop()
      controlsRef.current = null
      // Small delay to let ZXing fully release the camera before restarting
      await new Promise(r => setTimeout(r, 150))
    }

    detectedRef.current = false
    setScanState('scanning')
    setErrorMsg(null)

    try {
      // Dynamic import — ZXing must never run on the server
      const { BrowserQRCodeReader } = await import('@zxing/browser')

      // Enumerate cameras using ZXing's own helper (no extra getUserMedia needed)
      const videoDevices = await BrowserQRCodeReader.listVideoInputDevices()
      if (videoDevices.length > 0) setCameras(videoDevices)

      const selectedId = deviceId ?? videoDevices[0]?.deviceId

      const reader = new BrowserQRCodeReader(undefined, {
        delayBetweenScanAttempts: 150,
        delayBetweenScanSuccess:  500,
      })

      const vid = videoRef.current
      if (!vid) return

      // decodeFromVideoDevice owns the video element completely —
      // do NOT touch srcObject or call play() ourselves
      const controls = await reader.decodeFromVideoDevice(
        selectedId,
        vid,
        async (result, _err, ctrl) => {
          if (!result || detectedRef.current) return
          const text = result.getText()
          // Aadhaar Secure QR is always a very long numeric string
          if (text.length < 100) return

          detectedRef.current = true
          ctrl.stop()
          setScanState('detected')

          const file = await captureFrame()
          if (file) setTimeout(() => onCapture(file), 500)
        },
      )

      controlsRef.current = controls
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Camera error'
      setErrorMsg(msg)
      setScanState('error')
    }
  }, [captureFrame, onCapture])

  // ── Re-start when active camera changes ───────────────────────────────
  useEffect(() => {
    startScanner(activeCam)
    return () => {
      // Stop ZXing cleanly on unmount / camera switch
      controlsRef.current?.stop()
      controlsRef.current = null
    }
  }, [activeCam, startScanner])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0,0,0,0.82)' }}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl"
        style={{ border: '3px solid #1A2340', boxShadow: '8px 8px 0 #F5C518', backgroundColor: '#1A2340' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4" style={{ borderBottom: '2px solid #F5C518' }}>
          <div className="flex items-center gap-2">
            <Camera size={20} color="#F5C518" />
            <span className="font-heading text-xl text-white">SCAN AADHAAR QR</span>
          </div>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-white/10 transition-colors">
            <X size={20} color="white" />
          </button>
        </div>

        {/* Video — owned entirely by ZXing, never touched by React */}
        <div className="relative bg-black" style={{ aspectRatio: '4/3' }}>
          <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
          <canvas ref={captureRef} style={{ display: 'none' }} />

          {/* Scanning overlay */}
          {scanState === 'scanning' && (
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="relative" style={{ width: 220, height: 220 }}>
                <div className="absolute top-0 left-0 w-10 h-10"
                  style={{ borderTop: '4px solid #F5C518', borderLeft: '4px solid #F5C518' }} />
                <div className="absolute top-0 right-0 w-10 h-10"
                  style={{ borderTop: '4px solid #F5C518', borderRight: '4px solid #F5C518' }} />
                <div className="absolute bottom-0 left-0 w-10 h-10"
                  style={{ borderBottom: '4px solid #F5C518', borderLeft: '4px solid #F5C518' }} />
                <div className="absolute bottom-0 right-0 w-10 h-10"
                  style={{ borderBottom: '4px solid #F5C518', borderRight: '4px solid #F5C518' }} />
                <div style={{
                  position: 'absolute', left: 10, right: 10, height: 2,
                  backgroundColor: '#00AECC',
                  animation: 'mlScan 2s ease-in-out infinite',
                }} />
              </div>
              <div className="absolute bottom-4 left-0 right-0 flex justify-center">
                <span className="font-sticker text-xs px-3 py-1 rounded-full"
                  style={{ backgroundColor: 'rgba(0,0,0,0.7)', color: '#F5C518', border: '1px solid #F5C518' }}>
                  POINT CAMERA AT AADHAAR QR CODE
                </span>
              </div>
            </div>
          )}

          {scanState === 'detected' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3"
              style={{ backgroundColor: 'rgba(0,0,0,0.65)' }}>
              <CheckCircle2 size={60} color="#7AC943" />
              <span className="font-heading text-3xl text-white">QR DETECTED!</span>
              <Loader2 size={22} color="#F5C518" className="animate-spin" />
            </div>
          )}

          {scanState === 'error' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center">
              <AlertTriangle size={40} color="#F0714A" />
              <p className="text-white text-sm font-body">{errorMsg}</p>
              <button className="btn-retro btn-retro-accent text-sm px-6 py-2"
                onClick={() => startScanner(activeCam)}>
                Retry
              </button>
            </div>
          )}
        </div>

        {/* Camera switcher + tips */}
        <div className="p-4 space-y-3">
          {cameras.length > 1 && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-sticker text-xs" style={{ color: 'rgba(255,255,255,0.5)' }}>CAMERA:</span>
              {cameras.map((cam, i) => (
                <button key={cam.deviceId}
                  onClick={() => setActiveCam(cam.deviceId)}
                  className="text-xs px-3 py-1 rounded-full border font-sticker transition-all"
                  style={activeCam === cam.deviceId || (!activeCam && i === 0)
                    ? { backgroundColor: '#F5C518', borderColor: '#F5C518', color: '#1A2340' }
                    : { borderColor: 'rgba(255,255,255,0.3)', color: 'white' }}>
                  {cam.label || `Camera ${i + 1}`}
                </button>
              ))}
            </div>
          )}
          <div className="text-xs font-body space-y-1" style={{ color: 'rgba(255,255,255,0.5)' }}>
            <p>• <strong style={{ color: 'rgba(255,255,255,0.85)' }}>mAadhaar</strong> → Share Aadhaar → Share QR → open full screen</p>
            <p>• Hold phone 15–25 cm from camera, fill the brackets</p>
            <p>• Reduce phone brightness to avoid glare</p>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes mlScan {
          0%,100% { top: 8%;  opacity: 1;   }
          50%      { top: 88%; opacity: 0.6; }
        }
      `}</style>
    </div>
  )
}
