// GET /api/tracks?platform=kugou&playlistId=xxx
import { NextRequest, NextResponse } from 'next/server'
import { getClient } from '@/lib/platforms'
import type { Platform } from '@/types/music'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const platform   = searchParams.get('platform') as Platform | null
  const playlistId = searchParams.get('playlistId')

  if (!platform || !['kugou', 'qq'].includes(platform)) {
    return NextResponse.json({ error: 'platform must be "kugou" or "qq"' }, { status: 400 })
  }
  if (!playlistId) {
    return NextResponse.json({ error: 'playlistId is required' }, { status: 400 })
  }

  try {
    const client = getClient(platform)
    const tracks = await client.getPlaylistTracks(playlistId)
    return NextResponse.json({ tracks })
  } catch (err) {
    console.error('[api/tracks]', err)
    return NextResponse.json({ error: 'Failed to fetch tracks' }, { status: 500 })
  }
}
