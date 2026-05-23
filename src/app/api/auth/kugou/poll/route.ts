// GET /api/auth/kugou/poll?sign=xxx
// Polls for scan status. On confirmed, saves credentials to session.

import { NextRequest, NextResponse } from 'next/server'
import { getIronSession }            from 'iron-session'
import { cookies }                   from 'next/headers'
import { pollKugouQR }               from '@/lib/auth/kugou-qr'
import { sessionOptions }            from '@/lib/session'
import type { SessionData }          from '@/lib/session'

export async function GET(req: NextRequest) {
  const sign = req.nextUrl.searchParams.get('sign')
  if (!sign) {
    return NextResponse.json({ error: 'sign is required' }, { status: 400 })
  }

  try {
    const result = await pollKugouQR(sign)

    if (result.status === 'confirmed' && result.cookie) {
      // Save to encrypted session cookie
      const session = await getIronSession<SessionData>(cookies(), sessionOptions)
      session.kugou = {
        nickname: result.nickname ?? 'Kugou User',
        userId:   result.userId   ?? '',
        cookie:   result.cookie,
      }
      await session.save()
    }

    return NextResponse.json({
      status:   result.status,
      nickname: result.nickname,
    })
  } catch (err) {
    console.error('[auth/kugou/poll]', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
