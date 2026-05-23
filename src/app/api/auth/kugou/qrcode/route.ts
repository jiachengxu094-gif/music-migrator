// GET /api/auth/kugou/qrcode
import { NextResponse }    from 'next/server'
import { generateKugouQR } from '@/lib/auth/kugou-qr'
import QRCode              from 'qrcode'

export async function GET() {
  try {
    const { qrcodeSign, qrcodeUrl, raw } = await generateKugouQR()

    // Log the raw response so we can see exactly what Kugou returns
    console.log('[kugou/qrcode] raw API response:', JSON.stringify(raw, null, 2))
    console.log('[kugou/qrcode] qrcodeSign:', qrcodeSign)
    console.log('[kugou/qrcode] qrcodeUrl:', qrcodeUrl)

    if (!qrcodeUrl) {
      // Return the raw response so we can inspect it in the browser too
      return NextResponse.json(
        { error: 'qrcodeUrl is empty', raw },
        { status: 500 }
      )
    }

    const dataUrl = await QRCode.toDataURL(qrcodeUrl, {
      width:  240,
      margin: 2,
      color: { dark: '#000000', light: '#ffffff' },
    })

    return NextResponse.json({ dataUrl, qrcodeSign })
  } catch (err) {
    console.error('[auth/kugou/qrcode]', err)
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
