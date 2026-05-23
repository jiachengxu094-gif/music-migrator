'use client'

import { useEffect, useState } from 'react'
import { Music2, ChevronDown, Loader2 } from 'lucide-react'
import { clsx } from 'clsx'
import { PlatformBadge } from './PlatformBadge'
import type { Platform, Playlist } from '@/types/music'

interface Props {
  platform: Platform
  selected: Playlist | null
  onSelect: (playlist: Playlist) => void
}

export function PlaylistPicker({ platform, selected, onSelect }: Props) {
  const [playlists, setPlaylists] = useState<Playlist[]>([])
  const [loading,   setLoading]   = useState(false)
  const [open,      setOpen]      = useState(false)
  const [error,     setError]     = useState<string | null>(null)

  useEffect(() => {
    setLoading(true)
    setError(null)
    fetch(`/api/playlists?platform=${platform}`)
      .then(r => r.json())
      .then(d => setPlaylists(d.playlists ?? []))
      .catch(() => setError('Failed to load playlists'))
      .finally(() => setLoading(false))
  }, [platform])

  return (
    <div className="relative">
      {/* Trigger */}
      <button
        onClick={() => setOpen(o => !o)}
        className={clsx(
          'w-full flex items-center justify-between px-4 py-3 rounded-xl border-2',
          'bg-white text-left transition-all duration-150',
          open
            ? platform === 'kugou'
              ? 'border-blue-400 ring-2 ring-blue-100'
              : 'border-green-400 ring-2 ring-green-100'
            : 'border-gray-200 hover:border-gray-300',
        )}
        disabled={loading}
      >
        <div className="flex items-center gap-3 min-w-0">
          <Music2 size={18} className="text-gray-400 shrink-0" />
          {loading ? (
            <span className="flex items-center gap-2 text-gray-400 text-sm">
              <Loader2 size={14} className="animate-spin" />
              Loading playlists…
            </span>
          ) : selected ? (
            <div className="min-w-0">
              <p className="font-medium text-gray-800 truncate">{selected.name}</p>
              <p className="text-xs text-gray-400">{selected.trackCount} songs</p>
            </div>
          ) : (
            <span className="text-gray-400 text-sm">Select a playlist…</span>
          )}
        </div>
        <ChevronDown
          size={16}
          className={clsx('text-gray-400 shrink-0 transition-transform', open && 'rotate-180')}
        />
      </button>

      {/* Dropdown */}
      {open && !loading && (
        <div className="absolute z-20 mt-2 w-full bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden animate-slide-up">
          {error ? (
            <p className="px-4 py-3 text-sm text-red-500">{error}</p>
          ) : playlists.length === 0 ? (
            <p className="px-4 py-3 text-sm text-gray-400">No playlists found</p>
          ) : (
            <ul className="max-h-64 overflow-y-auto divide-y divide-gray-50">
              {playlists.map(pl => (
                <li key={pl.id}>
                  <button
                    onClick={() => { onSelect(pl); setOpen(false) }}
                    className={clsx(
                      'w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-gray-50 transition-colors',
                      selected?.id === pl.id && 'bg-gray-50',
                    )}
                  >
                    <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-gray-100 to-gray-200 flex items-center justify-center shrink-0">
                      <Music2 size={16} className="text-gray-400" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-800 truncate">{pl.name}</p>
                      <p className="text-xs text-gray-400">{pl.trackCount} songs</p>
                    </div>
                    {selected?.id === pl.id && (
                      <div className={clsx(
                        'w-2 h-2 rounded-full shrink-0',
                        platform === 'kugou' ? 'bg-blue-500' : 'bg-green-500'
                      )} />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="px-4 py-2 border-t border-gray-100 flex justify-end">
            <PlatformBadge platform={platform} size="sm" />
          </div>
        </div>
      )}
    </div>
  )
}
