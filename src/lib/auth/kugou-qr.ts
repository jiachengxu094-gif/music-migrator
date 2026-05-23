// ─────────────────────────────────────────────────────────────────
//  Kugou Music — QR Code Login
//
//  The login-user.kugou.com API only accepts mainland China IPs.
//  Flow:
//    1. generateKugouQR()  → calls Kugou API, returns qrcodeSign + qrcodeUrl
//    2. Caller renders qrcodeUrl as a QR image (via qrcode package)
//    3. User scans with Kugou app → confirms
//    4. pollKugouQR(qrcodeSign) every 2s until status === 'confirmed'
//    5. Build cookie string from returned token + userId
//
//  QR URL format: https://h5.kugou.com/apps/loginQRCode/html/index.html?qrcode={sign}
// ─────────────────────────────────────────────────────────────────

import 'server-only'

const BASE = 'https://login-user.kugou.com'

export type ScanStatus = 'pending' | 'scanned' | 'confirmed' | 'expired' | 'error'

export interface QRGenResult {
  qrcodeSign: string
  qrcodeUrl:  string
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  raw: any
}

export interface PollResult {
  status:    ScanStatus
  token?:    string
  userId?:   string
  nickname?: string
  cookie?:   string
}

function headers() {
  return {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
    'Referer':    'https://www.kugou.com/',
    'Origin':     'https://www.kugou.com',
  }
}

// ── Step 1: Generate QR ───────────────────────────────────────────

export async function generateKugouQR(): Promise<QRGenResult> {
  // mid = a stable device identifier; we generate one per server restart
  const mid = randomHex(32)

  const params = new URLSearchParams({
    appid:    '1014',
    type:     '1',
    plat:     '4',
    srcappid: '2919',
    mid,
    t:        String(Date.now()),
  })

  const res  = await fetch(`${BASE}/v2/qrcode?${params}`, { headers: headers() })
  const text = await res.text()

  let data: Record<string, unknown>
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error(`Kugou returned non-JSON: ${text.slice(0, 300)}`)
  }

  const errorCode = data.error_code as number | undefined
  if (errorCode) {
    // 20010 = IP not allowed (must be mainland China)
    // 20006 = parameter error
    const msg = errorCode === 20010
      ? 'Kugou API requires a mainland China IP address. Make sure your server is running in China.'
      : `Kugou QR API error ${errorCode}: ${JSON.stringify(data)}`
    throw new Error(msg)
  }

  const d = (data.data as Record<string, unknown>) ?? data

  // The API returns the raw sign; we build the scannable H5 URL ourselves
  const qrcodeSign = String(d.qrcode_sign ?? d.sign ?? d.key ?? d.qrcode ?? '')

  if (!qrcodeSign) {
    throw new Error(`Could not find QR sign in response: ${JSON.stringify(data)}`)
  }

  // This is the URL the Kugou app scans
  const qrcodeUrl = `https://h5.kugou.com/apps/loginQRCode/html/index.html?qrcode=${qrcodeSign}`

  return { qrcodeSign, qrcodeUrl, raw: data }
}

// ── Step 2: Poll scan status ──────────────────────────────────────

export async function pollKugouQR(qrcodeSign: string): Promise<PollResult> {
  const params = new URLSearchParams({
    qrcode: qrcodeSign,
    t:      String(Date.now()),
  })

  const res  = await fetch(`${BASE}/v2/get_userinfo_qrcode?${params}`, { headers: headers() })
  const data = await res.json() as Record<string, unknown>
  const code = Number(data.status ?? data.errcode ?? -1)
  const d    = (data.data as Record<string, unknown>) ?? {}

  // 2 = waiting, 3 = scanned (awaiting confirm), 4 = confirmed, 5 = expired
  switch (code) {
    case 2:  return { status: 'pending' }
    case 3:  return { status: 'scanned' }
    case 4: {
      const token    = String(d.token   ?? '')
      const userId   = String(d.userid  ?? d.user_id ?? '')
      const nickname = String(d.nickname ?? d.username ?? 'Kugou User')
      return { status: 'confirmed', token, userId, nickname, cookie: buildKugouCookie({ token, userId }) }
    }
    case 5:  return { status: 'expired' }
    default: return { status: 'error' }
  }
}

// ── Cookie builder ────────────────────────────────────────────────

export function buildKugouCookie({ token, userId }: { token: string; userId: string }): string {
  return [`token=${token}`, `userid=${userId}`, `kugou_user_id=${userId}`].join('; ')
}

function randomHex(len: number) {
  return Array.from({ length: len }, () => Math.floor(Math.random() * 16).toString(16)).join('')
}
