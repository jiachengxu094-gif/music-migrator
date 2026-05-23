// ─────────────────────────────────────────────────────────────────
//  Kugou Music Adapter
//
//  SDK reference: https://gitcode.com/gh_mirrors/mu/music-api
//  (@s4p/music-api — Provider.kugou)
//
//  HOW TO SWAP IN YOUR SDK:
//  1. Replace the import below with your actual SDK import.
//  2. Map the SDK's response shape to the Track / Playlist types.
//  3. Everything else (API routes, matcher, UI) stays untouched.
// ─────────────────────────────────────────────────────────────────

import 'server-only'
import type { MusicPlatformClient } from './base'
import type { Playlist, Track } from '@/types/music'

// ── SDK import ────────────────────────────────────────────────────
// Replace this block with the actual SDK when available.
// The @s4p/music-api package is used here as the concrete implementation.
// If the package isn't installed yet, the mock fallback below is used automatically.
let sdkPlaylist: ((provider: string, id: string) => Promise<RawSdkTrack[]>) | null = null
let sdkSearch:   ((provider: string, query: string, limit?: number) => Promise<RawSdkTrack[]>) | null = null

try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const sdk = require('@s4p/music-api')
  sdkPlaylist = (_, id) => sdk.playlist(sdk.Provider.kugou, id)
  sdkSearch   = (_, q, l) => sdk.search(sdk.Provider.kugou, q, l)
} catch {
  console.warn('[KugouClient] @s4p/music-api not found — using mock data')
}

// ── Raw SDK shapes (match @s4p/music-api typings) ─────────────────
interface RawSdkTrack {
  id: string | number
  name?: string
  title?: string
  singer?: string
  artist?: string
  album?: string
  duration?: number
  pic?: string
  cover?: string
}

// ── Normaliser ────────────────────────────────────────────────────
function toTrack(raw: RawSdkTrack): Track {
  return {
    id:       String(raw.id),
    title:    raw.name ?? raw.title ?? 'Unknown',
    artist:   raw.singer ?? raw.artist ?? 'Unknown',
    album:    raw.album,
    duration: raw.duration,
    cover:    raw.pic ?? raw.cover,
    platform: 'kugou',
  }
}

// ── Mock data (used when SDK is not installed) ────────────────────
const MOCK_PLAYLISTS: Playlist[] = [
  { id: 'kg-pl-001', name: '我喜欢的音乐', trackCount: 128, platform: 'kugou' },
  { id: 'kg-pl-002', name: '最近收藏',     trackCount: 45,  platform: 'kugou' },
  { id: 'kg-pl-003', name: 'Chill 氛围',  trackCount: 62,  platform: 'kugou' },
]

const MOCK_TRACKS: Track[] = [
  { id: 'kg-t-001', title: '爱情转移',    artist: '陈奕迅', album: '认了吧',     platform: 'kugou' },
  { id: 'kg-t-002', title: '富士山下',    artist: '陈奕迅', album: '认了吧',     platform: 'kugou' },
  { id: 'kg-t-003', title: '好久不见',    artist: '陈奕迅', album: '认了吧',     platform: 'kugou' },
  { id: 'kg-t-004', title: '平凡之路',    artist: '朴树',   album: '猎户星座',   platform: 'kugou' },
  { id: 'kg-t-005', title: '漂洋过海来看你', artist: '娃娃', album: '漂洋过海来看你', platform: 'kugou' },
]

// ── Adapter ───────────────────────────────────────────────────────
export class KugouClient implements MusicPlatformClient {
  readonly platformName = 'Kugou Music'

  /** Per-request cookie override — set by API routes from the user session */
  private cookie: string

  constructor(cookie?: string) {
    // Priority: per-request session cookie > env var fallback
    this.cookie = cookie ?? process.env.KUGOU_COOKIE ?? ''
  }

  private authHeaders(): Record<string, string> {
    return this.cookie ? { Cookie: this.cookie } : {}
  }

  async getUserPlaylists(_userId?: string): Promise<Playlist[]> {
    // TODO: Replace with SDK call, e.g.:
    //   const data = await sdk.userPlaylist(Provider.kugou, userId)
    //   return data.map(p => ({ id: p.id, name: p.name, ... }))
    return MOCK_PLAYLISTS
  }

  async getPlaylistTracks(playlistId: string): Promise<Track[]> {
    if (!sdkPlaylist) return MOCK_TRACKS   // fallback

    const raw = await sdkPlaylist('kugou', playlistId)
    return raw.map(toTrack)
  }

  async searchTrack(query: string, limit = 5): Promise<Track[]> {
    if (!sdkSearch) {
      // Fuzzy-mock: return any track whose title or artist contains a query word
      const words = query.toLowerCase().split(/\s+/)
      return MOCK_TRACKS
        .filter(t =>
          words.some(w => t.title.toLowerCase().includes(w) || t.artist.toLowerCase().includes(w))
        )
        .slice(0, limit)
    }

    const raw = await sdkSearch('kugou', query, limit)
    return raw.map(toTrack)
  }

  async createPlaylist(name: string, _trackIds: string[]): Promise<Playlist> {
    // TODO: Replace with SDK call when write-API is available
    // e.g.: const p = await sdk.createPlaylist(Provider.kugou, name, trackIds)
    console.warn('[KugouClient] createPlaylist is a stub — no write API available yet')
    return {
      id:         `kg-new-${Date.now()}`,
      name,
      trackCount: _trackIds.length,
      platform:   'kugou',
    }
  }
}
