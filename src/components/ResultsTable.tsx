'use client'

import { useState } from 'react'
import { clsx } from 'clsx'
import { CheckCircle2, XCircle, ChevronDown, ChevronUp } from 'lucide-react'
import type { MigrationJob, MatchResult, MatchStatus } from '@/types/music'

interface Props {
  job: MigrationJob
}

type Filter = 'all' | MatchStatus

export function ResultsTable({ job }: Props) {
  const [filter,   setFilter]   = useState<Filter>('all')
  const [expanded, setExpanded] = useState<string | null>(null)

  const results = job.results.filter(r => filter === 'all' || r.status === filter)

  return (
    <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden animate-fade-in">
      {/* Toolbar */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
        <h3 className="font-semibold text-gray-800">
          Results
          <span className="ml-2 text-sm font-normal text-gray-400">
            ({results.length} tracks)
          </span>
        </h3>
        <div className="flex gap-2">
          {(['all', 'matched', 'not_found', 'pending'] as Filter[]).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={clsx(
                'text-xs px-3 py-1 rounded-full transition-colors',
                filter === f
                  ? 'bg-gray-800 text-white'
                  : 'bg-gray-100 text-gray-500 hover:bg-gray-200',
              )}
            >
              {f === 'all'       && 'All'}
              {f === 'matched'   && '✅ Matched'}
              {f === 'not_found' && '❌ Not Found'}
              {f === 'pending'   && '⏳ Pending'}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      {results.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-gray-400">No results yet</p>
      ) : (
        <div className="divide-y divide-gray-50">
          {results.map(result => (
            <ResultRow
              key={result.source.id}
              result={result}
              expanded={expanded === result.source.id}
              onToggle={() =>
                setExpanded(e => (e === result.source.id ? null : result.source.id))
              }
            />
          ))}
        </div>
      )}
    </div>
  )
}

function ResultRow({
  result,
  expanded,
  onToggle,
}: {
  result: MatchResult
  expanded: boolean
  onToggle: () => void
}) {
  const { source, matched, status, confidence, alternatives } = result
  const hasDetails = (alternatives?.length ?? 0) > 0 || status === 'matched'

  return (
    <div>
      {/* Main row */}
      <div
        className={clsx(
          'flex items-center gap-4 px-5 py-3 hover:bg-gray-50 transition-colors',
          hasDetails && 'cursor-pointer',
        )}
        onClick={hasDetails ? onToggle : undefined}
      >
        {/* Status icon */}
        <div className="shrink-0 w-5">
          {status === 'matched'   && <CheckCircle2 size={18} className="text-green-500" />}
          {status === 'not_found' && <XCircle      size={18} className="text-red-400" />}
          {status === 'pending'   && (
            <div className="w-4 h-4 rounded-full border-2 border-gray-200 animate-pulse-slow" />
          )}
        </div>

        {/* Source track */}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-800 truncate">{source.title}</p>
          <p className="text-xs text-gray-400 truncate">{source.artist}</p>
        </div>

        {/* Arrow & match */}
        {matched && (
          <>
            <div className="text-gray-300 shrink-0 text-sm">→</div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-700 truncate">{matched.title}</p>
              <p className="text-xs text-gray-400 truncate">{matched.artist}</p>
            </div>
          </>
        )}

        {/* Confidence badge */}
        {status === 'matched' && (
          <span
            className={clsx(
              'shrink-0 text-xs font-mono px-2 py-0.5 rounded-full',
              confidence >= 0.8
                ? 'bg-green-50 text-green-600'
                : confidence >= 0.5
                ? 'bg-yellow-50 text-yellow-600'
                : 'bg-orange-50 text-orange-600',
            )}
          >
            {Math.round(confidence * 100)}%
          </span>
        )}

        {/* Expand toggle */}
        {hasDetails && (
          <div className="shrink-0 text-gray-300">
            {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </div>
        )}
      </div>

      {/* Expanded details */}
      {expanded && hasDetails && (
        <div className="px-12 pb-4 space-y-2 bg-gray-50 border-t border-gray-100">
          {matched && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-1">Best match</p>
              <TrackChip
                title={matched.title}
                artist={matched.artist}
                album={matched.album}
                highlight
              />
            </div>
          )}
          {(alternatives?.length ?? 0) > 0 && (
            <div>
              <p className="text-xs font-medium text-gray-500 mb-1">Alternatives</p>
              <div className="space-y-1">
                {alternatives!.map(alt => (
                  <TrackChip key={alt.id} title={alt.title} artist={alt.artist} album={alt.album} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function TrackChip({
  title, artist, album, highlight = false,
}: {
  title: string; artist: string; album?: string; highlight?: boolean
}) {
  return (
    <div
      className={clsx(
        'flex items-center gap-3 px-3 py-2 rounded-lg text-sm',
        highlight ? 'bg-green-50 border border-green-100' : 'bg-white border border-gray-100',
      )}
    >
      <div className="min-w-0">
        <span className="font-medium text-gray-800">{title}</span>
        <span className="text-gray-400 mx-1">·</span>
        <span className="text-gray-500">{artist}</span>
        {album && <span className="text-gray-400 text-xs ml-2">({album})</span>}
      </div>
    </div>
  )
}
