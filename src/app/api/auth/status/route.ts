// GET /api/auth/status
// Returns which platforms the current user is logged into.

import { NextResponse }    from 'next/server'
import { getIronSession }  from 'iron-session'
import { cookies }         from 'next/headers'
import { sessionOptions }  from '@/lib/session'
import type { SessionData } from '@/lib/session'

export async function GET() {
  const session = await getIronSession<SessionData>(cookies(), sessionOptions)

  return NextResponse.json({
    kugou: session.kugou
      ? { loggedIn: true,  nickname: session.kugou.nickname, userId: session.kugou.userId }
      : { loggedIn: false },
    qq: session.qq
      ? { loggedIn: true,  nickname: session.qq.nickname,    userId: session.qq.userId }
      : { loggedIn: false },
  })
}
