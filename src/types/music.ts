// ─────────────────────────────────────────────────────────────────
//  Core domain types shared across the entire application
// ─────────────────────────────────────────────────────────────────

export type Platform = 'kugou' | 'qq'

/** A single music track with normalised metadata */
export interface Track {
  id: string
  title: string
  artist: string        // Primary artist name
  album?: string
  duration?: number     // Seconds
  cover?: string        // Cover art URL
  platform: Platform
}

/** A playlist on a given platform */
export interface Playlist {
  id: string
  name: string
  description?: string
  trackCount: number
  cover?: string
  platform: Platform
  createdBy?: string
}

// ─── Migration types ──────────────────────────────────────────────

export type MatchStatus = 'matched' | 'not_found' | 'pending'

/** The result of trying to match one track on the target platform */
export interface MatchResult {
  source: Track
  matched?: Track        // Best match found on the target platform
  status: MatchStatus
  confidence: number     // 0–1 similarity score
  alternatives?: Track[] // Other candidates the user could pick manually
}

export type MigrationStatus =
  | 'idle'
  | 'fetching_source'
  | 'matching'
  | 'creating_playlist'
  | 'completed'
  | 'failed'

/** Full state of one migration job */
export interface MigrationJob {
  id: string
  sourcePlatform: Platform
  targetPlatform: Platform
  sourcePlaylist: Playlist
  targetPlaylistName: string
  results: MatchResult[]
  status: MigrationStatus
  error?: string
  createdAt: string      // ISO-8601
  completedAt?: string
  /** Created playlist ID on the target platform (set when status=completed) */
  targetPlaylistId?: string
}

// ── UI helpers (safe to import in client components) ──────────────

export const STATUS_LABELS: Record<MigrationStatus, string> = {
  idle:              'Idle',
  fetching_source:   'Fetching source playlist…',
  matching:          'Matching tracks…',
  creating_playlist: 'Creating target playlist…',
  completed:         'Completed',
  failed:            'Failed',
}

// ─── API request / response shapes ───────────────────────────────

export interface GetPlaylistsRequest {
  platform: Platform
  userId?: string
}

export interface GetPlaylistsResponse {
  playlists: Playlist[]
}

export interface GetTracksRequest {
  platform: Platform
  playlistId: string
}

export interface GetTracksResponse {
  tracks: Track[]
}

export interface MigrateRequest {
  sourcePlatform: Platform
  targetPlatform: Platform
  sourcePlaylistId: string
  targetPlaylistName: string
}

export interface MigrateResponse {
  job: MigrationJob
}
