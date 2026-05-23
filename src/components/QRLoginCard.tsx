'use client'

import { useEffect, useState, useCallback } from 'react'
import { Loader2, RefreshCw, CheckCircle2, ScanLine, KeyRound, ChevronDown } from 'lucide-react'
import { clsx } from 'clsx'
import type { Platform } from '@/types/music'

type QRStatus = 'loading' | 'ready' | 'scanned' | 'confirmed' | 'expired' | 'error'
type LoginMode = 'qr' | 'manual'

interface Props {
  platform:  Platform
  onSuccess: (nickname: string) => void
}

const CFG = {
  kugou: {
    name:      'Kugou Music',
    emoji:     '🎵',
    color:     'blue',
    appName:   'Kugou App',
    qrcodeApi: '/api/auth/kugou/qrcode',
    pollApi:   (k: string) => `/api/auth/kugou/poll?sign=${encodeURIComponent(k)}`,
    keyField:  'qrcodeSign' as const,
    cookieApi: '/api/auth/kugou/cookie',
    cookieHint: 'Open kugou.com → F12 → Network tab → copy Cookie header value',
  },
  qq: {
    name:      'QQ Music',
    emoji:     '🎶',
    color:     'green',
    appName:   'QQ Music App',
    qrcodeApi: '/api/auth/qq/qrcode',
    pollApi:   (k: string) => `/api/auth/qq/poll?qrsig=${encodeURIComponent(k)}`,
    keyField:  'qrsig' as const,
    cookieApi: '/api/auth/qq/cookie',
    cookieHint: 'Open y.qq.com → F12 → Network tab → copy Cookie header value',
  },
}

const POLL_MS   = 2000
const EXPIRY_MS = 3 * 60 * 1000

export function QRLoginCard({ platform, onSuccess }: Props) {
  const cfg = CFG[platform]

  const [mode,     setMode]     = useState<LoginMode>('qr')
  const [status,   setStatus]   = useState<QRStatus>('loading')
  const [dataUrl,  setDataUrl]  = useState('')
  const [pollKey,  setPollKey]  = useState('')
  const [nickname, setNickname] = useState('')
  const [error,    setError]    = useState('')

  // Manual cookie state
  const [cookieVal,  setCookieVal]  = useState('')
  const [saving,     setSaving]     = useState(false)
  const [cookieErr,  setCookieErr]  = useState('')

  const accent  = cfg.color === 'blue' ? 'blue'  : 'green'
  const ring    = `ring-${accent}-400`
  const text    = `text-${accent}-600`
  const bg      = `bg-${accent}-50`
  const border  = `border-${accent}-200`

  // ── Generate QR ───────────────────────────────────────────────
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
    } catch (e) {
      setError(String(e))
      setStatus('error')
    }
  }, [cfg])

  useEffect(() => { if (mode === 'qr') generateQR() }, [mode, generateQR])

  // Auto-expire
  useEffect(() => {
    if (status !== 'ready') return
    const t = setTimeout(() => setStatus('expired'), EXPIRY_MS)
    return () => clearTimeout(t)
  }, [status, dataUrl])

  // Poll
  useEffect(() => {
    if ((status !== 'ready' && status !== 'scanned') || !pollKey) return
    const iv = setInterval(async () => {
      try {
        const res  = await fetch(cfg.pollApi(pollKey))
        const data = await res.json()
        if (data.status === 'scanned')    setStatus('scanned')
        if (data.status === 'expired')  { setStatus('expired'); clearInterval(iv) }
        if (data.status === 'confirmed') {
          setStatus('confirmed')
          setNickname(data.nickname ?? '')
          clearInterval(iv)
          setTimeout(() => onSuccess(data.nickname ?? ''), 800)
        }
      } catch { /* keep polling */ }
    }, POLL_MS)
    return () => clearInterval(iv)
  }, [status, pollKey, cfg, onSuccess])

  // ── Manual cookie submit ──────────────────────────────────────
  async function handleCookieSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!cookieVal.trim()) return
    setSaving(true)
    setCookieErr('')

    try {
      const res  = await fetch(cfg.cookieApi, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ cookie: cookieVal.trim() }),
      })
      const data = await res.json()
      if (!res.ok || data.error) throw new Error(data.error ?? 'Invalid cookie')
      onSuccess(data.nickname ?? platform)
    } catch (e) {
      setCookieErr(String(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className={clsx('rounded-2xl border-2 p-5 space-y-4 transition-all', border, bg)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-xl">{cfg.emoji}</span>
          <h3 className={clsx('font-bold', text)}>{cfg.name}</h3>
        </div>
        {/* Mode toggle */}
        <div className="flex gap-1 bg-white rounded-lg p-0.5 border border-gray-200">
          <ModeBtn active={mode === 'qr'}     onClick={() => setMode('qr')}     label="QR" />
          <ModeBtn active={mode === 'manual'} onClick={() => setMode('manual')} label="Cookie" />
        </div>
      </div>

      {/* ── QR Mode ──────────────────────────────────────────── */}
      {mode === 'qr' && (
        <>
          <p className="text-xs text-gray-500 text-center">
            Open your {cfg.appName} → tap Scan
          </p>

          <div className="flex justify-center">
            <div className={clsx(
              'relative w-44 h-44 rounded-xl overflow-hidden bg-white border border-gray-100 flex items-center justify-center',
              status === 'ready' && `ring-2 ${ring}`,
            )}>
              {status === 'loading' && <Loader2 size={28} className="text-gray-300 animate-spin" />}

              {(status === 'ready' || status === 'scanned') && dataUrl && (
                <img src={dataUrl} alt="QR code" className="w-full h-full object-contain" />
              )}

              {status === 'scanned' && (
                <div className="absolute inset-0 bg-black/40 flex flex-col items-center justify-center text-white">
                  <ScanLine size={28} className="mb-1" />
                  <p className="text-xs font-medium">Confirm in app</p>
                </div>
              )}

              {status === 'confirmed' && (
                <div className={clsx('absolute inset-0 flex flex-col items-center justify-center', bg)}>
                  <CheckCircle2 size={36} className={text} />
                  <p className={clsx('text-sm font-bold mt-1', text)}>Done!</p>
                  {nickname && <p className="text-xs text-gray-500">{nickname}</p>}
                </div>
              )}

              {(status === 'expired' || status === 'error') && (
                <div className="absolute inset-0 bg-white/90 flex flex-col items-center justify-center px-3 gap-2">
                  {status === 'error' && (
                    <p className="text-xs text-red-500 text-center leading-tight">{error}</p>
                  )}
                  {status === 'expired' && (
                    <p className="text-xs text-amber-600 text-center">QR code expired</p>
                  )}
                  <button onClick={generateQR}
                    className="flex items-center gap-1 text-xs bg-gray-100 hover:bg-gray-200 px-3 py-1.5 rounded-full transition-colors">
                    <RefreshCw size={11} /> Refresh
                  </button>
                  {status === 'error' && (
                    <button onClick={() => setMode('manual')}
                      className={clsx('flex items-center gap-1 text-xs px-3 py-1.5 rounded-full transition-colors',
                        cfg.color === 'blue' ? 'bg-blue-100 text-blue-700 hover:bg-blue-200' : 'bg-green-100 text-green-700 hover:bg-green-200')}>
                      <KeyRound size={11} /> Use cookie instead
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="text-center text-xs text-gray-400 min-h-4">
            {status === 'loading'   && 'Generating QR code…'}
            {status === 'ready'     && 'Scan with your app'}
            {status === 'scanned'   && <span className={text}>✓ Scanned — confirm in app</span>}
            {status === 'confirmed' && <span className={clsx('font-bold', text)}>✓ Logged in as {nickname}</span>}
          </div>

          {/* Hint to switch if QR doesn't load */}
          {status !== 'confirmed' && (
            <button onClick={() => setMode('manual')}
              className="w-full flex items-center justify-center gap-1 text-xs text-gray-400 hover:text-gray-600 transition-colors">
              <ChevronDown size={12} /> QR not working? Enter cookie manually
            </button>
          )}
        </>
      )}

      {/* ── Manual Cookie Mode ───────────────────────────────── */}
      {mode === 'manual' && (
        <form onSubmit={handleCookieSubmit} className="space-y-3">
          <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-700 space-y-1">
            <p className="font-semibold">How to get your cookie:</p>
            <ol className="list-decimal list-inside space-y-0.5 leading-relaxed">
              <li>Open <strong>{cfg.name}</strong> website and log in</li>
              <li>Press <kbd className="bg-white border border-amber-300 rounded px-1">F12</kbd> → Network tab</li>
              <li>Refresh the page</li>
              <li>Click any request → Headers → copy <strong>cookie:</strong> value</li>
            </ol>
          </div>

          <textarea
            value={cookieVal}
            onChange={e => setCookieVal(e.target.value)}
            placeholder={`Paste ${cfg.name} cookie here…`}
            rows={3}
            className={clsx(
              'w-full text-xs font-mono px-3 py-2 rounded-lg border-2 bg-white resize-none',
              'focus:outline-none transition-colors placeholder:text-gray-300',
              cfg.color === 'blue'
                ? 'border-blue-200 focus:border-blue-400'
                : 'border-green-200 focus:border-green-400',
            )}
          />

          {cookieErr && (
            <p className="text-xs text-red-500">{cookieErr}</p>
          )}

          <button type="submit" disabled={!cookieVal.trim() || saving}
            className={clsx(
              'w-full py-2 rounded-lg text-sm font-semibold text-white transition-all',
              cookieVal.trim() && !saving
                ? cfg.color === 'blue'
                  ? 'bg-blue-500 hover:bg-blue-600'
                  : 'bg-green-500 hover:bg-green-600'
                : 'bg-gray-200 text-gray-400 cursor-not-allowed',
            )}>
            {saving ? <span className="flex items-center justify-center gap-2"><Loader2 size={14} className="animate-spin" /> Saving…</span> : 'Save Cookie'}
          </button>
        </form>
      )}
    </div>
  )
}

function ModeBtn({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button onClick={onClick}
      className={clsx('px-2 py-1 text-xs rounded font-medium transition-colors',
        active ? 'bg-gray-800 text-white' : 'text-gray-400 hover:text-gray-600')}>
      {label}
    </button>
  )
}
