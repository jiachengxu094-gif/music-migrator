// ─────────────────────────────────────────────────────────────────
//  Migration Orchestrator
//
//  Ties together: source fetch → fuzzy match → target create.
//  Emits streaming progress via a ReadableStream (SSE-friendly).
// ─────────────────────────────────────────────────────────────────

import 'server-only'
import { v4 as uuidv4 }     from 'uuid'
import { matchAllTracks }   from './matcher'
import { getClient }         from './platforms'
import type { MigrationJob, MigrationStatus, MatchResult, Platform } from '@/types/music'

// ── In-memory job store (replace with Redis / DB in production) ──
const jobStore = new Map<string, MigrationJob>()

export function getJob(id: string): MigrationJob | undefined {
  return jobStore.get(id)
}

export function listJobs(): MigrationJob[] {
  return Array.from(jobStore.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  )
}

function updateJob(id: string, patch: Partial<MigrationJob>): MigrationJob {
  const job = jobStore.get(id)
  if (!job) throw new Error(`Job ${id} not found`)
  const updated = { ...job, ...patch }
  jobStore.set(id, updated)
  return updated
}

// ── Main runner ──────────────────────────────────────────────────
export interface RunMigrationOptions {
  sourcePlatform:   Platform
  targetPlatform:   Platform
  sourcePlaylistId: string
  targetPlaylistName: string
  /** Authenticated cookie for the source platform (from user session) */
  sourceCookie?: string
  /** Authenticated cookie for the target platform (from user session) */
  targetCookie?: string
  /** ms delay between search calls — set via SEARCH_DELAY_MS env var */
  delayMs?: number
}

/**
 * Creates a job record immediately (status = 'fetching_source'), then runs
 * the full pipeline asynchronously in the background.
 *
 * The caller can poll GET /api/migrate?jobId=xxx to track progress.
 */
export function startMigration(opts: RunMigrationOptions): MigrationJob {
  const jobId = uuidv4()

  // Placeholder for sourcePlaylist — filled in once fetched
  const job: MigrationJob = {
    id:                jobId,
    sourcePlatform:    opts.sourcePlatform,
    targetPlatform:    opts.targetPlatform,
    sourcePlaylist:    { id: opts.sourcePlaylistId, name: '…', trackCount: 0, platform: opts.sourcePlatform },
    targetPlaylistName: opts.targetPlaylistName,
    results:           [],
    status:            'fetching_source',
    createdAt:         new Date().toISOString(),
  }
  jobStore.set(jobId, job)

  // Fire-and-forget
  runPipeline(jobId, opts).catch(err => {
    console.error(`[migrator] job ${jobId} failed:`, err)
    updateJob(jobId, { status: 'failed', error: String(err) })
  })

  return job
}

async function runPipeline(jobId: string, opts: RunMigrationOptions) {
  const sourceClient = getClient(opts.sourcePlatform, opts.sourceCookie)
  const targetClient = getClient(opts.targetPlatform, opts.targetCookie)
  const delayMs      = opts.delayMs ?? Number(process.env.SEARCH_DELAY_MS ?? 200)

  // ── Step 1: Fetch source tracks ──────────────────────────────
  updateJob(jobId, { status: 'fetching_source' })
  const tracks = await sourceClient.getPlaylistTracks(opts.sourcePlaylistId)

  // Also resolve playlist metadata so we can display its name
  const playlists = await sourceClient.getUserPlaylists()
  const meta      = playlists.find(p => p.id === opts.sourcePlaylistId)

  updateJob(jobId, {
    sourcePlaylist: meta ?? {
      id:         opts.sourcePlaylistId,
      name:       `Playlist ${opts.sourcePlaylistId}`,
      trackCount: tracks.length,
      platform:   opts.sourcePlatform,
    },
    results: tracks.map(t => ({ source: t, status: 'pending' as const, confidence: 0 })),
    status:  'matching',
  })

  // ── Step 2: Match each track ──────────────────────────────────
  const matchResults: MatchResult[] = []

  await matchAllTracks(
    tracks,
    targetClient,
    delayMs,
    (completed, total, result) => {
      matchResults.push(result)
      const job = jobStore.get(jobId)!
      const updatedResults = [...job.results]
      updatedResults[completed - 1] = result
      jobStore.set(jobId, { ...job, results: updatedResults })
      console.log(`[migrator] ${jobId}: matched ${completed}/${total} — ${result.status}`)
    },
  )

  // ── Step 3: Create target playlist ───────────────────────────
  updateJob(jobId, { status: 'creating_playlist' })

  const matchedIds = matchResults
    .filter(r => r.status === 'matched' && r.matched)
    .map(r => r.matched!.id)

  const targetPlaylist = await targetClient.createPlaylist(opts.targetPlaylistName, matchedIds)

  updateJob(jobId, {
    status:           'completed',
    results:          matchResults,
    targetPlaylistId: targetPlaylist.id,
    completedAt:      new Date().toISOString(),
  })
}

// ── Status helpers ───────────────────────────────────────────────
export function summariseJob(job: MigrationJob) {
  const total     = job.results.length
  const matched   = job.results.filter(r => r.status === 'matched').length
  const notFound  = job.results.filter(r => r.status === 'not_found').length
  const pending   = job.results.filter(r => r.status === 'pending').length
  return { total, matched, notFound, pending, matchRate: total ? matched / total : 0 }
}

// STATUS_LABELS lives in @/types/music to avoid pulling server-only code into client components
