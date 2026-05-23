// GET /api/auth/qq/qrcode
// Generates a QQ Music QR login code.
// Returns: { dataUrl, qrsig } — dataUrl is the QR image PNG, qrsig is used for polling.

import { NextResponse }   from 'next/server'
import { generateQQQR }   from '@/lib/auth/qq-qr'

export async function GET() {
  try {
    const { dataUrl, qrsig } = await generateQQQR()
    return NextResponse.json({ dataUrl, qrsig })
  } catch (err) {
    console.error('[auth/qq/qrcode]', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
