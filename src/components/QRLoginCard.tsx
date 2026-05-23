'use client'

import { useEffect, useState, useCallback } from 'react'
import { Loader2, RefreshCw, CheckCircle2, ScanLine } from 'lucide-react'
import { clsx } from 'clsx'
import type { Platform } from '@/types/music'

type QRStatus = 'loading' | 'ready' | 'scanned' | 'confirmed' | 'expired' | 'error'

interface Props {
  platform:  Platform
  onSuccess: (nickname: string) => void
}

const PLATFORM_CONFIG = {
  kugou: {
    name:       'Kugou Music',
    emoji:      '🎵',
    color:      'blue',
    appName:    'Kugou App',
    qrcodeApi:  '/api/auth/kugou/qrcode',
    pollApi:    (key: string) => `/api/auth/kugou/poll?sign=${encodeURIComponent(key)}`,
    keyField:   'qrcodeSign' as const,
  },
  qq: {
    name:       'QQ Music',
    emoji:      '🎶',
    color:      'green',
    appName:    'QQ Music App',
    qrcodeApi:  '/api/auth/qq/qrcode',
    pollApi:    (key: string) => `/api/auth/qq/poll?qrsig=${encodeURIComponent(key)}`,
    keyField:   'qrsig' as const,
  },
}

const POLL_INTERVAL = 2000   // ms
const QR_EXPIRY_MS  = 3 * 60 * 1000  // 3 minutes

export function QRLoginCard({ platform, onSuccess }: Props) {
  const cfg = PLATFORM_CONFIG[platform]

  const [status,   setStatus]   = useState<QRStatus>('loading')
  const [dataUrl,  setDataUrl]  = useState<string>('')
  const [pollKey,  setPollKey]  = useState<string>('')
  const [nickname, setNickname] = useState<string>('')
  const [error,    setError]    = useState<string>('')

  // ── Generate a new QR code ──────────────────────────────────────
  const generateQR = useCallback(async () => {
    setStatus('loading')
    setError('')
    setDataUrl('')
    setPollKey('')

    try {
      const res  = await fetch(cfg.qrcodeApi)
      const data = await res.json()

      if (!res.ok || data.error) throw new Error(data.error ?? 'Failed to generate QR')

      setDataUrl(data.dataUrl)
      setPollKey(data[cfg.keyField])
      setStatus('ready')
    } catch (err) {
      setError(String(err))
      setStatus('error')
    }
  }, [cfg])

  // Generate on mount
  useEffect(() => { generateQR() }, [generateQR])

  // ── Auto-refresh QR after expiry ────────────────────────────────
  useEffect(() => {
    if (status !== 'ready') return
    const timer = setTimeout(() => setStatus('expired'), QR_EXPIRY_MS)
    return () => clearTimeout(timer)
  }, [status, dataUrl])

  // ── Poll for scan status ────────────────────────────────────────
  useEffect(() => {
    if (status !== 'ready' && status !== 'scanned') return
    if (!pollKey) return

    const interval = setInterval(async () => {
      try {
        const res  = await fetch(cfg.pollApi(pollKey))
        const data = await res.json()

        switch (data.status) {
          case 'scanned':
            setStatus('scanned')
            break
          case 'confirmed':
            setStatus('confirmed')
            setNickname(data.nickname ?? '')
            clearInterval(interval)
            setTimeout(() => onSuccess(data.nickname ?? ''), 800)
            break
          case 'expired':
            setStatus('expired')
            clearInterval(interval)
            break
        }
      } catch {
        // Network hiccup — keep polling
      }
    }, POLL_INTERVAL)

    return () => clearInterval(interval)
  }, [status, pollKey, cfg, onSuccess])

  // ── Colour helpers ──────────────────────────────────────────────
  const ringColor  = cfg.color === 'blue' ? 'ring-blue-400'  : 'ring-green-400'
  const textColor  = cfg.color === 'blue' ? 'text-blue-600'  : 'text-green-600'
  const bgColor    = cfg.color === 'blue' ? 'bg-blue-50'     : 'bg-green-50'
  const borderColor = cfg.color === 'blue' ? 'border-blue-200' : 'border-green-200'

  return (
    <div className={clsx('rounded-2xl border-2 p-6 space-y-4 transition-all', borderColor, bgColor)}>
      {/* Header */}
      <div className="text-center">
        <span className="text-2xl">{cfg.emoji}</span>
        <h3 className={clsx('font-bold text-lg mt-1', textColor)}>{cfg.name}</h3>
        <p className="text-xs text-gray-500 mt-0.5">Scan with your {cfg.appName}</p>
      </div>

      {/* QR Code area */}
      <div className="flex items-center justify-center">
        <div
          className={clsx(
            'relative w-48 h-48 rounded-xl overflow-hidden bg-white border border-gray-100',
            'flex items-center justify-center',
            status === 'ready' && `ring-2 ${ringColor}`,
          )}
        >
          {/* Loading spinner */}
          {status === 'loading' && (
            <Loader2 size={32} className="text-gray-300 animate-spin" />
          )}

          {/* QR image */}
          {(status === 'ready' || status === 'scanned') && dataUrl && (
            <img
              src={dataUrl}
              alt={`${cfg.name} login QR code`}
              className="w-full h-full object-contain"
            />
          )}

          {/* Scanned overlay */}
          {status === 'scanned' && (
            <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center text-white">
              <ScanLine size={32} className="mb-1" />
              <p className="text-xs font-medium">Confirm in app</p>
            </div>
          )}

          {/* Confirmed overlay */}
          {status === 'confirmed' && (
            <div className={clsx('absolute inset-0 flex flex-col items-center justify-center', bgColor)}>
              <CheckCircle2 size={40} className={textColor} />
              <p className={clsx('text-sm font-semibold mt-2', textColor)}>Login Success!</p>
              {nickname && <p className="text-xs text-gray-500 mt-1">{nickname}</p>}
            </div>
          )}

          {/* Expired overlay */}
          {status === 'expired' && (
            <div className="absolute inset-0 bg-white/90 flex flex-col items-center justify-center">
              <p className="text-sm text-gray-500 mb-3">QR code expired</p>
              <button
                onClick={generateQR}
                className="flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-full transition-colors"
              >
                <RefreshCw size={12} /> Refresh
              </button>
            </div>
          )}

          {/* Error overlay */}
          {status === 'error' && (
            <div className="absolute inset-0 bg-white/90 flex flex-col items-center justify-center px-3">
              <p className="text-xs text-red-500 text-center mb-2">{error}</p>
              <button
                onClick={generateQR}
                className="flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-gray-900 bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-full transition-colors"
              >
                <RefreshCw size={12} /> Retry
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Status label */}
      <div className="text-center min-h-5">
        {status === 'loading'   && <p className="text-xs text-gray-400">Generating QR code…</p>}
        {status === 'ready'     && <p className="text-xs text-gray-500">Open your {cfg.appName} and scan</p>}
        {status === 'scanned'   && <p className={clsx('text-xs font-medium', textColor)}>✓ Scanned — confirm in the app</p>}
        {status === 'confirmed' && <p className={clsx('text-xs font-bold', textColor)}>✓ Logged in as {nickname}</p>}
        {status === 'expired'   && <p className="text-xs text-amber-500">QR code expired — click refresh</p>}
      </div>
    </div>
  )
}
