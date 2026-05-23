'use client'

import { useEffect, useState, useCallback } from 'react'
import { useRouter }         from 'next/navigation'
import { Music2, LogOut, ArrowRight, CheckCircle2 } from 'lucide-react'
import { clsx }              from 'clsx'
import { QRLoginCard }       from '@/components/QRLoginCard'

interface AuthStatus {
  loggedIn:  boolean
  nickname?: string
  userId?:   string
}
interface SessionStatus {
  kugou: AuthStatus
  qq:    AuthStatus
}

export default function LoginPage() {
  const router = useRouter()

  const [auth,    setAuth]    = useState<SessionStatus | null>(null)
  const [loading, setLoading] = useState(true)

  // ── Fetch current session status ─────────────────────────────
  const refreshStatus = useCallback(async () => {
    const res  = await fetch('/api/auth/status')
    const data = await res.json()
    setAuth(data)
    setLoading(false)
  }, [])

  useEffect(() => { refreshStatus() }, [refreshStatus])

  // ── Logout one platform ──────────────────────────────────────
  async function logout(platform: 'kugou' | 'qq') {
    await fetch(`/api/auth/logout?platform=${platform}`, { method: 'POST' })
    refreshStatus()
  }

  // ── Both logged in → enable the "Start migrating" button ─────
  const bothLoggedIn = auth?.kugou.loggedIn && auth?.qq.loggedIn

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-8 h-8 border-2 border-blue-400 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-100">
      {/* Header */}
      <header className="border-b border-gray-200 bg-white/80 backdrop-blur-sm">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-green-500 flex items-center justify-center">
            <Music2 size={16} className="text-white" />
          </div>
          <div>
            <h1 className="font-bold text-gray-900 leading-none">Music Migrator</h1>
            <p className="text-xs text-gray-400">Sign in to both platforms</p>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-10 space-y-8">
        {/* Instructions */}
        <div className="text-center space-y-2">
          <h2 className="text-2xl font-bold text-gray-800">Connect your accounts</h2>
          <p className="text-gray-500 text-sm max-w-md mx-auto">
            Scan each QR code with the corresponding app on your phone.
            No password is stored — only a temporary session token.
          </p>
        </div>

        {/* Steps indicator */}
        <div className="flex items-center justify-center gap-3 text-sm">
          <StepChip n={1} done={!!auth?.kugou.loggedIn} label="Login Kugou" color="blue" />
          <div className="w-8 h-px bg-gray-200" />
          <StepChip n={2} done={!!auth?.qq.loggedIn}    label="Login QQ Music" color="green" />
          <div className="w-8 h-px bg-gray-200" />
          <StepChip n={3} done={bothLoggedIn ?? false}  label="Migrate!" color="purple" />
        </div>

        {/* QR cards */}
        <div className="grid sm:grid-cols-2 gap-5">
          {/* Kugou */}
          {auth?.kugou.loggedIn ? (
            <LoggedInCard
              platform="kugou"
              nickname={auth.kugou.nickname ?? ''}
              onLogout={() => logout('kugou')}
            />
          ) : (
            <QRLoginCard platform="kugou" onSuccess={() => refreshStatus()} />
          )}

          {/* QQ Music */}
          {auth?.qq.loggedIn ? (
            <LoggedInCard
              platform="qq"
              nickname={auth.qq.nickname ?? ''}
              onLogout={() => logout('qq')}
            />
          ) : (
            <QRLoginCard platform="qq" onSuccess={() => refreshStatus()} />
          )}
        </div>

        {/* CTA */}
        <div className="text-center">
          <button
            disabled={!bothLoggedIn}
            onClick={() => router.push('/')}
            className={clsx(
              'inline-flex items-center gap-2 px-8 py-3.5 rounded-xl font-semibold text-white transition-all',
              bothLoggedIn
                ? 'bg-gradient-to-r from-blue-500 to-green-500 hover:from-blue-600 hover:to-green-600 shadow-md hover:shadow-lg active:scale-[.98]'
                : 'bg-gray-200 text-gray-400 cursor-not-allowed',
            )}
          >
            Start Migrating <ArrowRight size={18} />
          </button>
          {!bothLoggedIn && (
            <p className="text-xs text-gray-400 mt-2">
              Log in to both platforms to continue
            </p>
          )}
        </div>
      </main>
    </div>
  )
}

// ── Sub-components ────────────────────────────────────────────────

function StepChip({
  n, done, label, color,
}: {
  n: number; done: boolean; label: string; color: 'blue' | 'green' | 'purple'
}) {
  const colors = {
    blue:   { bg: 'bg-blue-500',   ring: 'ring-blue-200',   text: 'text-blue-600' },
    green:  { bg: 'bg-green-500',  ring: 'ring-green-200',  text: 'text-green-600' },
    purple: { bg: 'bg-purple-500', ring: 'ring-purple-200', text: 'text-purple-600' },
  }
  const c = colors[color]
  return (
    <div className="flex items-center gap-1.5">
      <div className={clsx(
        'w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white',
        done ? c.bg : 'bg-gray-200 text-gray-400',
        done && `ring-2 ${c.ring}`,
      )}>
        {done ? '✓' : n}
      </div>
      <span className={clsx('text-xs font-medium hidden sm:block', done ? c.text : 'text-gray-400')}>
        {label}
      </span>
    </div>
  )
}

function LoggedInCard({
  platform, nickname, onLogout,
}: {
  platform: 'kugou' | 'qq'; nickname: string; onLogout: () => void
}) {
  const isKugou = platform === 'kugou'
  return (
    <div className={clsx(
      'rounded-2xl border-2 p-6 flex flex-col items-center justify-center gap-3 text-center',
      isKugou ? 'border-blue-200 bg-blue-50' : 'border-green-200 bg-green-50',
    )}>
      <CheckCircle2 size={40} className={isKugou ? 'text-blue-500' : 'text-green-500'} />
      <div>
        <p className={clsx('font-bold text-lg', isKugou ? 'text-blue-700' : 'text-green-700')}>
          {isKugou ? '🎵 Kugou Music' : '🎶 QQ Music'}
        </p>
        <p className="text-sm text-gray-600 mt-0.5">Logged in as <strong>{nickname}</strong></p>
      </div>
      <button
        onClick={onLogout}
        className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-red-500 transition-colors mt-1"
      >
        <LogOut size={13} /> Switch account
      </button>
    </div>
  )
}
