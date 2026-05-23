// POST /api/auth/kugou/cookie
// Manual cookie login fallback — saves a user-pasted cookie to their session.
import { NextRequest, NextResponse } from 'next/server'
import { getIronSession }            from 'iron-session'
import { cookies }                   from 'next/headers'
import { sessionOptions }            from '@/lib/session'
import type { SessionData }          from '@/lib/session'

export async function POST(req: NextRequest) {
  const { cookie } = await req.json() as { cookie?: string }

  if (!cookie?.trim()) {
    return NextResponse.json({ error: 'Cookie is required' }, { status: 400 })
  }

  // Try to extract userid from the cookie string for a display name
  const useridMatch = cookie.match(/userid=(\d+)/)
  const nickname    = useridMatch ? `Kugou User ${useridMatch[1]}` : 'Kugou User'

  const session   = await getIronSession<SessionData>(cookies(), sessionOptions)
  session.kugou   = { nickname, userId: useridMatch?.[1] ?? '', cookie: cookie.trim() }
  await session.save()

  return NextResponse.json({ ok: true, nickname })
}
