'use client'

import { clsx } from 'clsx'
import { CheckCircle2, XCircle, Clock, Loader2 } from 'lucide-react'
import type { MigrationJob, MigrationStatus } from '@/types/music'
import { STATUS_LABELS } from '@/types/music'

interface Props {
  job: MigrationJob
}

export function MigrationProgress({ job }: Props) {
  const total    = job.results.length
  const matched  = job.results.filter(r => r.status === 'matched').length
  const notFound = job.results.filter(r => r.status === 'not_found').length
  const done     = matched + notFound
  const pct      = total > 0 ? Math.round((done / total) * 100) : 0

  const isRunning = ['fetching_source', 'matching', 'creating_playlist'].includes(job.status)

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6 space-y-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-semibold text-gray-800">Migration Job</h3>
          <p className="text-xs text-gray-400 font-mono mt-0.5">{job.id.slice(0, 8)}</p>
        </div>
        <StatusChip status={job.status} />
      </div>

      {/* Progress bar */}
      {(isRunning || job.status === 'completed') && total > 0 && (
        <div>
          <div className="flex justify-between text-xs text-gray-500 mb-1.5">
            <span>{STATUS_LABELS[job.status]}</span>
            <span>{done}/{total}</span>
          </div>
          <div className="w-full bg-gray-100 rounded-full h-2.5 overflow-hidden">
            <div
              className={clsx(
                'h-full rounded-full transition-all duration-300',
                job.status === 'completed' ? 'bg-green-500' : 'bg-blue-500',
              )}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      )}

      {/* Stats row */}
      {done > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <StatCard
            icon={<CheckCircle2 size={18} className="text-green-500" />}
            label="Matched"
            value={matched}
            color="text-green-600"
          />
          <StatCard
            icon={<XCircle size={18} className="text-red-400" />}
            label="Not Found"
            value={notFound}
            color="text-red-500"
          />
          <StatCard
            icon={<Clock size={18} className="text-gray-300" />}
            label="Pending"
            value={total - done}
            color="text-gray-400"
          />
        </div>
      )}

      {/* Error */}
      {job.status === 'failed' && job.error && (
        <div className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-600">
          {job.error}
        </div>
      )}
    </div>
  )
}

function StatCard({
  icon, label, value, color,
}: {
  icon: React.ReactNode; label: string; value: number; color: string
}) {
  return (
    <div className="flex flex-col items-center gap-1 p-3 rounded-xl bg-gray-50">
      {icon}
      <span className={clsx('text-xl font-bold tabular-nums', color)}>{value}</span>
      <span className="text-xs text-gray-400">{label}</span>
    </div>
  )
}

function StatusChip({ status }: { status: MigrationStatus }) {
  const map: Record<MigrationStatus, { label: string; cls: string; spin?: boolean }> = {
    idle:              { label: 'Idle',       cls: 'bg-gray-100 text-gray-500' },
    fetching_source:   { label: 'Fetching',   cls: 'bg-blue-100 text-blue-600',  spin: true },
    matching:          { label: 'Matching',   cls: 'bg-blue-100 text-blue-600',  spin: true },
    creating_playlist: { label: 'Creating',   cls: 'bg-purple-100 text-purple-600', spin: true },
    completed:         { label: 'Done ✓',     cls: 'bg-green-100 text-green-600' },
    failed:            { label: 'Failed',     cls: 'bg-red-100 text-red-600' },
  }
  const { label, cls, spin } = map[status]
  return (
    <span className={clsx('inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full', cls)}>
      {spin && <Loader2 size={12} className="animate-spin" />}
      {label}
    </span>
  )
}
