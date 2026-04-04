'use client'

import { useRef, useState } from 'react'
import { Upload, FileImage, Loader2, AlertCircle } from 'lucide-react'

interface AadhaarFileUploadProps {
  /** Called with the raw decoded Aadhaar QR string on success */
  onQrDetected: (qrData: string) => void
}

/**
 * Custom Aadhaar QR image uploader.
 *
 * Unlike the built-in <LogInWithAnonAadhaar /> component (which uses jsQR and
 * fails on JPEG artefacts / low-res photos), this uses @zxing/browser which
 * handles dense Version-40 QR codes reliably from any reasonable image.
 *
 * Flow: user picks image → ZXing decodes → validate Aadhaar length → onQrDetected
 * The parent calls processAadhaarArgs() + startReq() with the raw string.
 */
export function AadhaarFileUpload({ onQrDetected }: AadhaarFileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isDecoding, setIsDecoding] = useState(false)
  const [fileName,   setFileName]   = useState<string | null>(null)
  const [error,      setError]      = useState<string | null>(null)

  const decodeFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('Please upload an image file (PNG or JPEG).')
      return
    }

    setIsDecoding(true)
    setError(null)
    setFileName(file.name)

    try {
      // Dynamic import — keep ZXing out of the SSR bundle
      const { BrowserQRCodeReader } = await import('@zxing/browser')
      const reader = new BrowserQRCodeReader()

      // Create a temporary object URL so ZXing can load the image
      const url = URL.createObjectURL(file)
      try {
        const result = await reader.decodeFromImageUrl(url)
        const text = result.getText()

        // Aadhaar Secure QR is always a very long numeric-dominant string (>1000 chars)
        if (text.length < 100) {
          setError('QR decoded but does not look like an Aadhaar Secure QR. Make sure you are using the QR from mAadhaar → Share QR.')
          return
        }

        onQrDetected(text)
      } finally {
        URL.revokeObjectURL(url)
      }
    } catch (e) {
      // ZXing sometimes throws Error with an undefined .message when no QR is found
      const msg = (e instanceof Error ? (e.message ?? '') : String(e ?? '')).toLowerCase()
      if (msg === '' || msg.includes('not found') || msg.includes('no multiformat') || msg.includes('decode')) {
        setError('No QR code found in this image. Use a clean full-screen screenshot from mAadhaar → Share QR — not a photo of your phone screen.')
      } else {
        setError(`Could not read QR: ${msg || 'unknown error'}`)
      }
    } finally {
      setIsDecoding(false)
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) decodeFile(f)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setIsDragging(false)
    const f = e.dataTransfer.files[0]
    if (f) decodeFile(f)
  }

  return (
    <div className="space-y-2">
      <div
        className="border-3 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors"
        style={{
          borderColor: isDragging ? '#00AECC' : '#1A2340',
          backgroundColor: isDragging ? 'rgba(0,174,204,0.08)' : 'white',
        }}
        onDragOver={e => { e.preventDefault(); setIsDragging(true) }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        onClick={() => !isDecoding && inputRef.current?.click()}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleChange}
        />

        {isDecoding ? (
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="w-8 h-8 animate-spin text-[#00AECC]" />
            <p className="font-heading text-sm text-[#1A2340]">Reading QR code…</p>
          </div>
        ) : fileName ? (
          <div className="flex flex-col items-center gap-1">
            <FileImage className="w-8 h-8 text-[#1A2340]/50" />
            <p className="font-heading text-sm font-semibold text-[#1A2340]">{fileName}</p>
            <p className="text-xs text-[#1A2340]/50">Click to change</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Upload className="w-8 h-8 text-[#1A2340]/40" />
            <p className="font-heading text-sm font-semibold text-[#1A2340]">
              Drop Aadhaar QR image here or <span style={{ color: '#00AECC' }}>click to browse</span>
            </p>
            <p className="text-xs text-[#1A2340]/50">PNG or JPEG screenshot from mAadhaar</p>
          </div>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2 bg-red-50 border-2 border-red-300 rounded-xl p-3 text-red-700 font-heading text-xs">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  )
}
