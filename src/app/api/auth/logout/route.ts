// POST /api/auth/logout?platform=kugou|qq|all
// Clears the session for one or both platforms.

import { NextRequest, NextResponse } from 'next/server'
import { getIronSession }            from 'iron-session'
import { cookies }                   from 'next/headers'
import { sessionOptions }            from '@/lib/session'
import type { SessionData }          from '@/lib/session'

export async function POST(req: NextRequest) {
  const platform = req.nextUrl.searchParams.get('platform') ?? 'all'
  const session  = await getIronSession<SessionData>(cookies(), sessionOptions)

  if (platform === 'all') {
    session.destroy()
  } else if (platform === 'kugou') {
    session.kugou = undefined
    await session.save()
  } else if (platform === 'qq') {
    session.qq = undefined
    await session.save()
  }

  return NextResponse.json({ ok: true })
}
