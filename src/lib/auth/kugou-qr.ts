// ─────────────────────────────────────────────────────────────────
//  Kugou Music — QR Code Login
//
//  Flow:
//    1. generateQR()   → returns { qrcodeSign, qrcodeUrl }
//    2. Display the QR code image (encoded by the caller via qrcode pkg)
//    3. User opens Kugou app → taps "Scan QR"
//    4. pollScan(qrcodeSign) every 2s → returns status
//    5. On status === 'confirmed' → buildCookie(result) for API calls
//
//  Reference: https://login-user.kugou.com (unofficial)
// ─────────────────────────────────────────────────────────────────

const BASE = 'https://login-user.kugou.com'

// ── Types ─────────────────────────────────────────────────────────

export type ScanStatus = 'pending' | 'scanned' | 'confirmed' | 'expired' | 'error'

export interface QRGenResult {
  /** Unique sign used to poll scan status */
  qrcodeSign: string
  /** The content to encode as a QR image — a kugou:// deep-link or URL */
  qrcodeUrl:  string
}

export interface PollResult {
  status:   ScanStatus
  token?:   string
  userId?:  string
  nickname?: string
  cookie?:  string
}

// ── Helpers ───────────────────────────────────────────────────────

function jsonHeaders() {
  return {
    'Content-Type':  'application/x-www-form-urlencoded',
    'User-Agent':    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
    'Referer':       'https://www.kugou.com/',
  }
}

// ── Step 1: Generate QR ───────────────────────────────────────────

export async function generateKugouQR(): Promise<QRGenResult> {
  const params = new URLSearchParams({
    appid:     '1014',
    type:      '1',
    plat:      '4',
    srcappid:  '2919',
    t:         String(Date.now()),
  })

  const res  = await fetch(`${BASE}/v2/qrcode?${params}`, {
    headers: jsonHeaders(),
  })
  const data = await res.json()

  // data.data.qrcode  = deep-link URL to encode as QR image
  // data.data.qrcode_sign = unique key for polling
  if (data.status !== 1 && data.errcode !== undefined) {
    throw new Error(`Kugou QR generation failed: ${data.errmsg ?? JSON.stringify(data)}`)
  }

  const d = data.data ?? data
  return {
    qrcodeSign: d.qrcode_sign ?? d.sign ?? '',
    qrcodeUrl:  d.qrcode      ?? d.url  ?? '',
  }
}

// ── Step 2: Poll scan status ──────────────────────────────────────

export async function pollKugouQR(qrcodeSign: string): Promise<PollResult> {
  const params = new URLSearchParams({
    qrcode: qrcodeSign,
    t:      String(Date.now()),
  })

  const res  = await fetch(`${BASE}/v2/get_userinfo_qrcode?${params}`, {
    headers: jsonHeaders(),
  })
  const data = await res.json()

  const code = data.status ?? data.errcode ?? -1

  // Status meanings (Kugou convention):
  //   2 = waiting to be scanned
  //   3 = scanned, waiting for user to confirm
  //   4 = confirmed / success
  //   5 = expired
  switch (code) {
    case 2:
      return { status: 'pending' }

    case 3:
      return { status: 'scanned' }

    case 4: {
      const d       = data.data ?? data
      const token   = d.token   ?? ''
      const userId  = String(d.userid ?? d.user_id ?? '')
      const nickname = d.nickname ?? d.username ?? 'Kugou User'

      // Build a cookie string from the returned credentials
      const cookie = buildKugouCookie({ token, userId })

      return { status: 'confirmed', token, userId, nickname, cookie }
    }

    case 5:
      return { status: 'expired' }

    default:
      return { status: 'error' }
  }
}

// ── Step 3: Build cookie string ───────────────────────────────────

export function buildKugouCookie({ token, userId }: { token: string; userId: string }): string {
  // Kugou API calls need these cookies for authenticated requests
  return [
    `token=${token}`,
    `userid=${userId}`,
    `kugou_user_id=${userId}`,
  ].join('; ')
}
