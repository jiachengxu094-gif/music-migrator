'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter }          from 'next/navigation'
import { ArrowRight, ArrowLeftRight, Music2, Loader2, Send, LogOut } from 'lucide-react'
import { clsx } from 'clsx'
import { PlaylistPicker }     from '@/components/PlaylistPicker'
import { MigrationProgress }  from '@/components/MigrationProgress'
import { ResultsTable }       from '@/components/ResultsTable'
import { PlatformBadge }      from '@/components/PlatformBadge'
import type { Platform, Playlist, MigrationJob } from '@/types/music'

interface AuthInfo { loggedIn: boolean; nickname?: string }
interface SessionStatus { kugou: AuthInfo; qq: AuthInfo }

// ── Helper ────────────────────────────────────────────────────────
const PLATFORM_LABELS: Record<Platform, { name: string; color: string; gradient: string }> = {
  kugou: {
    name:     'Kugou Music',
    color:    'text-blue-600',
    gradient: 'from-blue-500 to-blue-600',
  },
  qq: {
    name:     'QQ Music',
    color:    'text-green-600',
    gradient: 'from-green-500 to-green-600',
  },
}

const POLL_INTERVAL_MS = 1500

export default function Home() {
  const router = useRouter()

  // ── Auth guard ────────────────────────────────────────────────
  const [auth, setAuth] = useState<SessionStatus | null>(null)
  useEffect(() => {
    fetch('/api/auth/status')
      .then(r => r.json())
      .then((d: SessionStatus) => {
        setAuth(d)
        if (!d.kugou.loggedIn || !d.qq.loggedIn) {
          router.push('/login')
        }
      })
  }, [router])

  async function handleLogout() {
    await fetch('/api/auth/logout?platform=all', { method: 'POST' })
    router.push('/login')
  }

  // ── Platform direction ────────────────────────────────────────
  const [source, setSource] = useState<Platform>('kugou')
  const [target, setTarget] = useState<Platform>('qq')

  // ── Selection state ───────────────────────────────────────────
  const [sourcePlaylist,    setSourcePlaylist]    = useState<Playlist | null>(null)
  const [targetPlaylistName, setTargetPlaylistName] = useState('')

  // ── Job state ─────────────────────────────────────────────────
  const [job,        setJob]        = useState<MigrationJob | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [formError,  setFormError]  = useState<string | null>(null)

  // ── Swap source ↔ target ──────────────────────────────────────
  function swap() {
    setSource(target)
    setTarget(source)
    setSourcePlaylist(null)
    setTargetPlaylistName('')
  }

  // ── Prefill target name from source playlist ──────────────────
  useEffect(() => {
    if (sourcePlaylist && !targetPlaylistName) {
      setTargetPlaylistName(`${sourcePlaylist.name} (imported)`)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourcePlaylist])

  // ── Start migration ───────────────────────────────────────────
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!sourcePlaylist || !targetPlaylistName.trim()) return

    setFormError(null)
    setSubmitting(true)

    try {
      const res = await fetch('/api/migrate', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
          sourcePlatform:   source,
          targetPlatform:   target,
          sourcePlaylistId: sourcePlaylist.id,
          targetPlaylistName: targetPlaylistName.trim(),
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Migration failed')
      setJob(data.job)
    } catch (err) {
      setFormError(String(err))
    } finally {
      setSubmitting(false)
    }
  }

  // ── Poll for job updates ──────────────────────────────────────
  const pollJob = useCallback(async (jobId: string) => {
    const res  = await fetch(`/api/migrate?id=${jobId}`)
    const data = await res.json()
    if (data.job) setJob(data.job)
    return data.job as MigrationJob
  }, [])

  useEffect(() => {
    if (!job) return
    const terminal = ['completed', 'failed']
    if (terminal.includes(job.status)) return

    const timer = setInterval(async () => {
      const updated = await pollJob(job.id)
      if (terminal.includes(updated?.status)) clearInterval(timer)
    }, POLL_INTERVAL_MS)

    return () => clearInterval(timer)
  }, [job, pollJob])

  // ── Derived ───────────────────────────────────────────────────
  const isRunning  = job && !['completed', 'failed'].includes(job.status)
  const canSubmit  = !!sourcePlaylist && !!targetPlaylistName.trim() && !submitting && !isRunning

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-gray-100">
      {/* ── Header ─────────────────────────────────────────────── */}
      <header className="border-b border-gray-200 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-green-500 flex items-center justify-center">
              <Music2 size={16} className="text-white" />
            </div>
            <div>
              <h1 className="font-bold text-gray-900 leading-none">Music Migrator</h1>
              <p className="text-xs text-gray-400">Kugou ↔ QQ Music</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {auth && (
              <div className="hidden sm:flex items-center gap-2 text-xs text-gray-500">
                <span className="text-blue-600 font-medium">{auth.kugou.nickname}</span>
                <span className="text-gray-300">·</span>
                <span className="text-green-600 font-medium">{auth.qq.nickname}</span>
              </div>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-red-500 transition-colors px-2 py-1 rounded-lg hover:bg-red-50"
            >
              <LogOut size={13} /> Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 space-y-6">
        {/* ── Migration form ──────────────────────────────────── */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Platform direction selector */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-4">
            <h2 className="font-semibold text-gray-800">Choose Direction</h2>

            <div className="flex items-center gap-3">
              {/* Source platform */}
              <div className="flex-1">
                <PlatformCard
                  platform={source}
                  label="From"
                  active
                  gradient={PLATFORM_LABELS[source].gradient}
                />
              </div>

              {/* Swap button */}
              <button
                type="button"
                onClick={swap}
                className="shrink-0 w-10 h-10 rounded-full border-2 border-gray-200 bg-white flex items-center justify-center hover:border-gray-300 hover:bg-gray-50 transition-all active:scale-95"
                title="Swap platforms"
              >
                <ArrowLeftRight size={16} className="text-gray-500" />
              </button>

              {/* Target platform */}
              <div className="flex-1">
                <PlatformCard
                  platform={target}
                  label="To"
                  active={false}
                  gradient={PLATFORM_LABELS[target].gradient}
                />
              </div>
            </div>
          </div>

          {/* Source playlist */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-gray-800">Source Playlist</h2>
              <PlatformBadge platform={source} size="sm" />
            </div>
            <PlaylistPicker
              platform={source}
              selected={sourcePlaylist}
              onSelect={setSourcePlaylist}
            />
          </div>

          {/* Target playlist name */}
          <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold text-gray-800">New Playlist Name</h2>
              <PlatformBadge platform={target} size="sm" />
            </div>
            <input
              type="text"
              value={targetPlaylistName}
              onChange={e => setTargetPlaylistName(e.target.value)}
              placeholder={`Name for the new playlist on ${PLATFORM_LABELS[target].name}…`}
              className={clsx(
                'w-full px-4 py-3 rounded-xl border-2 bg-white text-sm transition-all',
                'placeholder:text-gray-300 focus:outline-none',
                target === 'qq'
                  ? 'focus:border-green-400 focus:ring-2 focus:ring-green-100'
                  : 'focus:border-blue-400 focus:ring-2 focus:ring-blue-100',
                'border-gray-200',
              )}
            />
          </div>

          {/* Error */}
          {formError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-600">
              {formError}
            </div>
          )}

          {/* Submit */}
          <button
            type="submit"
            disabled={!canSubmit}
            className={clsx(
              'w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-semibold text-white transition-all',
              canSubmit
                ? 'bg-gradient-to-r from-blue-500 to-green-500 hover:from-blue-600 hover:to-green-600 active:scale-[.98] shadow-md hover:shadow-lg'
                : 'bg-gray-200 text-gray-400 cursor-not-allowed',
            )}
          >
            {submitting ? (
              <><Loader2 size={18} className="animate-spin" /> Starting…</>
            ) : isRunning ? (
              <><Loader2 size={18} className="animate-spin" /> Migration Running…</>
            ) : (
              <><Send size={18} /> Start Migration <ArrowRight size={16} /></>
            )}
          </button>
        </form>

        {/* ── Live job progress ───────────────────────────────── */}
        {job && <MigrationProgress job={job} />}

        {/* ── Results table ───────────────────────────────────── */}
        {job && job.results.length > 0 && <ResultsTable job={job} />}

        {/* ── Completed CTA ───────────────────────────────────── */}
        {job?.status === 'completed' && (
          <div className="rounded-2xl bg-gradient-to-r from-blue-50 to-green-50 border border-green-200 p-6 text-center animate-fade-in">
            <p className="text-2xl mb-2">🎉</p>
            <p className="font-semibold text-gray-800">Migration Complete!</p>
            <p className="text-sm text-gray-500 mt-1">
              Playlist &ldquo;<strong>{job.targetPlaylistName}</strong>&rdquo; created on{' '}
              <span className={PLATFORM_LABELS[job.targetPlatform].color}>
                {PLATFORM_LABELS[job.targetPlatform].name}
              </span>
            </p>
            <button
              onClick={() => {
                setJob(null)
                setSourcePlaylist(null)
                setTargetPlaylistName('')
              }}
              className="mt-4 text-sm text-gray-500 underline hover:text-gray-700"
            >
              Start another migration
            </button>
          </div>
        )}
      </main>
    </div>
  )
}

// ── Small platform card ───────────────────────────────────────────
function PlatformCard({
  platform, label, active, gradient,
}: {
  platform: Platform; label: string; active: boolean; gradient: string
}) {
  const names: Record<Platform, string> = { kugou: 'Kugou', qq: 'QQ Music' }
  const emojis: Record<Platform, string> = { kugou: '🎵', qq: '🎶' }

  return (
    <div
      className={clsx(
        'rounded-xl p-4 text-center border-2 transition-all',
        active
          ? 'border-transparent bg-gradient-to-br shadow-sm text-white ' + gradient
          : 'border-gray-200 bg-gray-50 text-gray-600',
      )}
    >
      <p className={clsx('text-xs font-medium mb-1', active ? 'text-white/70' : 'text-gray-400')}>
        {label}
      </p>
      <p className="text-lg">{emojis[platform]}</p>
      <p className={clsx('text-sm font-semibold mt-0.5', active ? 'text-white' : 'text-gray-700')}>
        {names[platform]}
      </p>
    </div>
  )
}
