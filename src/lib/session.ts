// ─────────────────────────────────────────────────────────────────
//  iron-session configuration
//  Each visitor gets an encrypted, tamper-proof cookie that stores
//  their platform credentials — nothing is held server-side.
// ─────────────────────────────────────────────────────────────────

import type { SessionOptions } from 'iron-session'

// Per-platform credential shape stored in the session cookie
export interface PlatformSession {
  /** Human readable user name shown in the UI */
  nickname: string
  /** Platform user ID */
  userId: string
  /** Formatted cookie string passed to every API call, e.g. "token=xxx; userid=yyy" */
  cookie: string
}

// Shape of the full session object
export interface SessionData {
  kugou?: PlatformSession
  qq?: PlatformSession
}

// iron-session configuration — password MUST be ≥32 chars
export const sessionOptions: SessionOptions = {
  password: process.env.SESSION_SECRET ?? 'music-migrator-default-secret-key-change-me-32ch',
  cookieName: 'music_migrator_session',
  cookieOptions: {
    secure:   process.env.NODE_ENV === 'production',
    httpOnly: true,
    sameSite: 'lax',
    maxAge:   60 * 60 * 24 * 7, // 7 days
  },
}

declare module 'iron-session' {
  interface IronSessionData extends SessionData {}
}
