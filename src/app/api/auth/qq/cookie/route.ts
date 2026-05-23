// POST /api/auth/qq/cookie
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

  // Extract uin/musicid from cookie for display
  const uinMatch = cookie.match(/uin=o?0*(\d+)/) ?? cookie.match(/p_uin=o?0*(\d+)/)
  const nickname = uinMatch ? `QQ User ${uinMatch[1]}` : 'QQ User'

  const session = await getIronSession<SessionData>(cookies(), sessionOptions)
  session.qq    = { nickname, userId: uinMatch?.[1] ?? '', cookie: cookie.trim() }
  await session.save()

  return NextResponse.json({ ok: true, nickname })
}
