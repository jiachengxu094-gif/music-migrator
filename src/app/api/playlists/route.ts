// GET /api/playlists?platform=kugou|qq
import { NextRequest, NextResponse } from 'next/server'
import { getIronSession }            from 'iron-session'
import { cookies }                   from 'next/headers'
import { getClient }                 from '@/lib/platforms'
import { sessionOptions }            from '@/lib/session'
import type { SessionData }          from '@/lib/session'
import type { Platform }             from '@/types/music'

export async function GET(req: NextRequest) {
  const platform = req.nextUrl.searchParams.get('platform') as Platform | null

  if (!platform || !['kugou', 'qq'].includes(platform)) {
    return NextResponse.json({ error: 'platform must be "kugou" or "qq"' }, { status: 400 })
  }

  // Pull the user's cookie from their encrypted session
  const session      = await getIronSession<SessionData>(cookies(), sessionOptions)
  const platformData = session[platform]
  const cookie       = platformData?.cookie ?? undefined

  try {
    const client    = getClient(platform, cookie)
    const playlists = await client.getUserPlaylists()
    return NextResponse.json({ playlists })
  } catch (err) {
    console.error('[api/playlists]', err)
    return NextResponse.json({ error: 'Failed to fetch playlists' }, { status: 500 })
  }
}
