// ─────────────────────────────────────────────────────────────────
//  QQ Music — QR Code Login (via Tencent ptlogin2)
//
//  Flow:
//    1. generateQR() → fetches PNG binary from ptqrshow, returns
//       it as a base64 data-URL + a session cookie (qrsig)
//    2. Display the <img src={dataUrl} /> in the browser
//    3. User opens QQ Music app → taps "Scan"
//    4. pollScan(qrsig) every 2s → returns status
//    5. On status === 'confirmed' → musicid + musickey are in the result
//
//  Reference: Tencent ptlogin2 (unofficial documentation)
//  AppID 716027609 = QQ Music web
// ─────────────────────────────────────────────────────────────────

const PTSHOW  = 'https://ssl.ptlogin2.qq.com/ptqrshow'
const PTLOGIN = 'https://ssl.ptlogin2.qq.com/ptqrlogin'

// ── Types ─────────────────────────────────────────────────────────

export type ScanStatus = 'pending' | 'scanned' | 'confirmed' | 'expired' | 'error'

export interface QRGenResult {
  /** Base64 PNG data URL — plug directly into <img src> */
  dataUrl:  string
  /** The qrsig cookie value — required for polling */
  qrsig:    string
}

export interface PollResult {
  status:   ScanStatus
  musicid?:  string
  musickey?: string
  nickname?: string
  cookie?:   string
}

// ── Helpers ───────────────────────────────────────────────────────

/** Tencent's proprietary hash used to derive ptqrtoken from qrsig */
function hash33(qrsig: string): number {
  let e = 0
  for (let i = 0; i < qrsig.length; i++) {
    e += (e << 5) + qrsig.charCodeAt(i)
    e &= 2147483647
  }
  return e
}

function baseHeaders(cookie = '') {
  return {
    'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
    Referer:      'https://y.qq.com/',
    Origin:       'https://y.qq.com',
    ...(cookie ? { Cookie: cookie } : {}),
  }
}

// ── Step 1: Generate QR image ────────────────────────────────────

export async function generateQQQR(): Promise<QRGenResult> {
  const ts  = Date.now()
  const url = `${PTSHOW}?appid=716027609&e=2&l=M&s=3&d=72&v=4&t=${ts / 1000}&daid=383&pt_3rd_aid=0`

  const res = await fetch(url, { headers: baseHeaders() })

  if (!res.ok) {
    throw new Error(`ptqrshow returned ${res.status}`)
  }

  // Extract qrsig from Set-Cookie header
  const setCookies = res.headers.getSetCookie?.() ?? []
  let qrsig = ''
  for (const c of setCookies) {
    const m = c.match(/qrsig=([^;]+)/)
    if (m) { qrsig = m[1]; break }
  }

  if (!qrsig) {
    // Fallback: check the single cookie header (older Node versions)
    const single = res.headers.get('set-cookie') ?? ''
    const m = single.match(/qrsig=([^;]+)/)
    if (m) qrsig = m[1]
  }

  // Convert binary PNG → base64 data URL
  const buf     = Buffer.from(await res.arrayBuffer())
  const dataUrl = `data:image/png;base64,${buf.toString('base64')}`

  return { dataUrl, qrsig }
}

// ── Step 2: Poll scan status ──────────────────────────────────────

export async function pollQQQR(qrsig: string): Promise<PollResult> {
  const ptqrtoken = hash33(qrsig)
  const ts        = Date.now()

  const params = new URLSearchParams({
    u1:          'https://y.qq.com/',
    ptqrtoken:   String(ptqrtoken),
    ptredirect:  '0',
    h:           '1',
    t:           '1',
    g:           '1',
    from_ui:     '1',
    ptlang:      '2052',
    action:      `0-0-${ts}`,
    js_ver:      '20102616',
    js_type:     '1',
    login_sig:   '',
    pt_uistyle:  '40',
    aid:         '716027609',
    daid:        '383',
    pt_3rd_aid:  '0',
    has_onekey:  '1',
  })

  const res = await fetch(`${PTLOGIN}?${params}`, {
    headers: baseHeaders(`qrsig=${qrsig}`),
    redirect: 'manual',
  })

  const text = await res.text()

  // Response is a JS string like: ptuiCB('66','0','https://...','0','二维码已失效','')
  const codeMatch = text.match(/ptuiCB\('(\d+)'/)
  const code      = codeMatch ? parseInt(codeMatch[1]) : -1

  // Status codes:
  //  65 = not yet scanned
  //  66 = scanned, waiting for confirm
  //   0 = success
  //  67 = expired / cancelled
  switch (code) {
    case 65:
      return { status: 'pending' }

    case 66:
      return { status: 'scanned' }

    case 0: {
      // Extract cookies from the response headers
      const allCookies = [
        ...(res.headers.getSetCookie?.() ?? []),
        res.headers.get('set-cookie') ?? '',
      ].join('; ')

      const musicid  = allCookies.match(/uin=o0*(\d+)/)?.[1]    ?? ''
      const musickey = allCookies.match(/p_skey=([^;]+)/)?.[1]  ?? ''
      const skey     = allCookies.match(/skey=([^;]+)/)?.[1]    ?? ''
      const nickname = text.match(/ptuiCB\('[^']*','[^']*','[^']*','[^']*','([^']+)'/)?.[1] ?? 'QQ User'

      const cookie = buildQQCookie({ musicid, musickey: musickey || skey })

      return { status: 'confirmed', musicid, musickey: musickey || skey, nickname, cookie }
    }

    case 67:
    default:
      return { status: code === 67 ? 'expired' : 'error' }
  }
}

// ── Step 3: Build cookie string ───────────────────────────────────

export function buildQQCookie({ musicid, musickey }: { musicid: string; musickey: string }): string {
  return [
    `uin=o0${musicid}`,
    `p_skey=${musickey}`,
    `p_uin=o0${musicid}`,
  ].join('; ')
}
