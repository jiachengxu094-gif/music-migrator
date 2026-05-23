// POST /api/migrate          — start a new migration job
// GET  /api/migrate?id=xxx   — poll job status
import { NextRequest, NextResponse } from 'next/server'
import { getIronSession }            from 'iron-session'
import { cookies }                   from 'next/headers'
import { startMigration, getJob, listJobs } from '@/lib/migrator'
import { sessionOptions }            from '@/lib/session'
import type { SessionData }          from '@/lib/session'
import type { MigrateRequest, Platform } from '@/types/music'

// ── POST: start migration ────────────────────────────────────────
export async function POST(req: NextRequest) {
  let body: MigrateRequest
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
  }

  const { sourcePlatform, targetPlatform, sourcePlaylistId, targetPlaylistName } = body

  const platforms: Platform[] = ['kugou', 'qq']
  if (!platforms.includes(sourcePlatform))  return NextResponse.json({ error: 'Invalid sourcePlatform' }, { status: 400 })
  if (!platforms.includes(targetPlatform))  return NextResponse.json({ error: 'Invalid targetPlatform' }, { status: 400 })
  if (sourcePlatform === targetPlatform)    return NextResponse.json({ error: 'Source and target must differ' }, { status: 400 })
  if (!sourcePlaylistId?.trim())            return NextResponse.json({ error: 'sourcePlaylistId required' }, { status: 400 })
  if (!targetPlaylistName?.trim())          return NextResponse.json({ error: 'targetPlaylistName required' }, { status: 400 })

  // Get per-user cookies from the session
  const session = await getIronSession<SessionData>(cookies(), sessionOptions)
  const sourceCookie = session[sourcePlatform]?.cookie
  const targetCookie = session[targetPlatform]?.cookie

  if (!sourceCookie) {
    return NextResponse.json({ error: `Not logged in to ${sourcePlatform}` }, { status: 401 })
  }
  if (!targetCookie) {
    return NextResponse.json({ error: `Not logged in to ${targetPlatform}` }, { status: 401 })
  }

  const job = startMigration({
    sourcePlatform,
    targetPlatform,
    sourcePlaylistId,
    targetPlaylistName,
    sourceCookie,
    targetCookie,
  })

  return NextResponse.json({ job }, { status: 202 })
}

// ── GET: poll status ─────────────────────────────────────────────
export async function GET(req: NextRequest) {
  const id = req.nextUrl.searchParams.get('id')

  if (!id) return NextResponse.json({ jobs: listJobs() })

  const job = getJob(id)
  if (!job) return NextResponse.json({ error: `Job "${id}" not found` }, { status: 404 })

  return NextResponse.json({ job })
}
