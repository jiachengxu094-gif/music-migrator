// ─────────────────────────────────────────────────────────────────
//  QQ Music Adapter
//
//  SDK reference: https://gitcode.com/gh_mirrors/mu/music-api
//  (@s4p/music-api — Provider.qq)
//
//  Same swap pattern as kugou.ts — only the provider token changes.
// ─────────────────────────────────────────────────────────────────

import 'server-only'
import type { MusicPlatformClient } from './base'
import type { Playlist, Track } from '@/types/music'

// ── SDK import ────────────────────────────────────────────────────
let sdkPlaylist: ((provider: string, id: string) => Promise<RawSdkTrack[]>) | null = null
let sdkSearch:   ((provider: string, query: string, limit?: number) => Promise<RawSdkTrack[]>) | null = null

try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const sdk = require('@s4p/music-api')
  sdkPlaylist = (_, id) => sdk.playlist(sdk.Provider.qq, id)
  sdkSearch   = (_, q, l) => sdk.search(sdk.Provider.qq, q, l)
} catch {
  console.warn('[QQClient] @s4p/music-api not found — using mock data')
}

// ── Raw SDK shapes ────────────────────────────────────────────────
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
    platform: 'qq',
  }
}

// ── Mock data ─────────────────────────────────────────────────────
const MOCK_PLAYLISTS: Playlist[] = [
  { id: 'qq-pl-001', name: '我喜欢的音乐', trackCount: 200, platform: 'qq' },
  { id: 'qq-pl-002', name: '华语流行',     trackCount: 88,  platform: 'qq' },
  { id: 'qq-pl-003', name: '欧美精选',     trackCount: 55,  platform: 'qq' },
]

const MOCK_TRACKS: Track[] = [
  { id: 'qq-t-001', title: '爱情转移',    artist: '陈奕迅', album: '认了吧',     platform: 'qq' },
  { id: 'qq-t-002', title: '富士山下',    artist: '陈奕迅', album: '认了吧',     platform: 'qq' },
  { id: 'qq-t-003', title: '好久不见',    artist: '陈奕迅', album: '认了吧',     platform: 'qq' },
  { id: 'qq-t-004', title: '平凡之路',    artist: '朴树',   album: '猎户星座',   platform: 'qq' },
  { id: 'qq-t-005', title: '漂洋过海来看你', artist: '娃娃', album: '漂洋过海来看你', platform: 'qq' },
]

// ── Adapter ───────────────────────────────────────────────────────
export class QQMusicClient implements MusicPlatformClient {
  readonly platformName = 'QQ Music'

  private cookie: string

  constructor(cookie?: string) {
    this.cookie = cookie ?? process.env.QQ_COOKIE ?? ''
  }

  private authHeaders(): Record<string, string> {
    return this.cookie ? { Cookie: this.cookie } : {}
  }

  async getUserPlaylists(_userId?: string): Promise<Playlist[]> {
    // TODO: Replace with SDK call:
    //   const data = await sdk.userPlaylist(Provider.qq, userId)
    //   return data.map(p => ({ ... }))
    return MOCK_PLAYLISTS
  }

  async getPlaylistTracks(playlistId: string): Promise<Track[]> {
    if (!sdkPlaylist) return MOCK_TRACKS

    const raw = await sdkPlaylist('qq', playlistId)
    return raw.map(toTrack)
  }

  async searchTrack(query: string, limit = 5): Promise<Track[]> {
    if (!sdkSearch) {
      const words = query.toLowerCase().split(/\s+/)
      return MOCK_TRACKS
        .filter(t =>
          words.some(w => t.title.toLowerCase().includes(w) || t.artist.toLowerCase().includes(w))
        )
        .slice(0, limit)
    }

    const raw = await sdkSearch('qq', query, limit)
    return raw.map(toTrack)
  }

  async createPlaylist(name: string, _trackIds: string[]): Promise<Playlist> {
    // TODO: Replace with SDK call when write-API is available
    console.warn('[QQClient] createPlaylist is a stub — no write API available yet')
    return {
      id:         `qq-new-${Date.now()}`,
      name,
      trackCount: _trackIds.length,
      platform:   'qq',
    }
  }
}
