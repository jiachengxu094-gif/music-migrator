// GET /api/auth/kugou/qrcode
// Generates a Kugou QR login code.
// Returns: { dataUrl, qrcodeSign } — dataUrl is the QR image, sign is used for polling.

import { NextResponse }      from 'next/server'
import { generateKugouQR }   from '@/lib/auth/kugou-qr'
import QRCode                from 'qrcode'

export async function GET() {
  try {
    const { qrcodeSign, qrcodeUrl } = await generateKugouQR()

    // Encode the returned deep-link URL as a scannable QR image
    const dataUrl = await QRCode.toDataURL(qrcodeUrl, {
      width:           240,
      margin:          2,
      color: { dark: '#000000', light: '#ffffff' },
    })

    return NextResponse.json({ dataUrl, qrcodeSign })
  } catch (err) {
    console.error('[auth/kugou/qrcode]', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
