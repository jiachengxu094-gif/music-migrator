// ─────────────────────────────────────────────────────────────────
//  Abstract interface every platform adapter must implement.
//  Swap out implementations without touching any other code.
// ─────────────────────────────────────────────────────────────────

import type { Playlist, Track } from '@/types/music'

export interface MusicPlatformClient {
  /** Human-readable platform name */
  readonly platformName: string

  /**
   * Fetch all playlists belonging to a user.
   * Pass an empty string to return the currently-authenticated user's playlists.
   */
  getUserPlaylists(userId?: string): Promise<Playlist[]>

  /** Fetch every track in a playlist (handles pagination internally) */
  getPlaylistTracks(playlistId: string): Promise<Track[]>

  /**
   * Full-text search — returns up to `limit` candidates ranked by relevance.
   * @param query  Usually "title artistName"
   * @param limit  Max results to return (default 5)
   */
  searchTrack(query: string, limit?: number): Promise<Track[]>

  /**
   * Create a new playlist and add the given track IDs to it.
   * @returns The newly created playlist
   */
  createPlaylist(name: string, trackIds: string[]): Promise<Playlist>
}
