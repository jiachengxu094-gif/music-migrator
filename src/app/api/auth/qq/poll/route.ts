// GET /api/auth/qq/poll?qrsig=xxx
// Polls QQ Music QR scan status. On confirmed, saves session.

import { NextRequest, NextResponse } from 'next/server'
import { getIronSession }            from 'iron-session'
import { cookies }                   from 'next/headers'
import { pollQQQR }                  from '@/lib/auth/qq-qr'
import { sessionOptions }            from '@/lib/session'
import type { SessionData }          from '@/lib/session'

export async function GET(req: NextRequest) {
  const qrsig = req.nextUrl.searchParams.get('qrsig')
  if (!qrsig) {
    return NextResponse.json({ error: 'qrsig is required' }, { status: 400 })
  }

  try {
    const result = await pollQQQR(qrsig)

    if (result.status === 'confirmed' && result.cookie) {
      const session = await getIronSession<SessionData>(cookies(), sessionOptions)
      session.qq = {
        nickname: result.nickname ?? 'QQ User',
        userId:   result.musicid  ?? '',
        cookie:   result.cookie,
      }
      await session.save()
    }

    return NextResponse.json({
      status:   result.status,
      nickname: result.nickname,
    })
  } catch (err) {
    console.error('[auth/qq/poll]', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
