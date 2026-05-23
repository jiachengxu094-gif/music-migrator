// ─────────────────────────────────────────────────────────────────
//  Song Matcher
//
//  Given a source Track, searches the target platform and returns
//  the best match with a confidence score (0–1).
//
//  Strategy:
//    1. Search with "title artist" combined query.
//    2. Re-rank results with Fuse.js weighted fuzzy scoring.
//    3. Pick the top result if score ≥ MATCH_THRESHOLD.
// ─────────────────────────────────────────────────────────────────

import Fuse, { type IFuseOptions } from 'fuse.js'
import type { Track, MatchResult } from '@/types/music'
import type { MusicPlatformClient } from './platforms/base'

const MATCH_THRESHOLD = 0.35   // Fuse score (lower = better match; 0 = perfect)
const SEARCH_LIMIT    = 8      // Candidates fetched per search

/** Normalise a string for comparison: lowercase, remove punctuation */
function norm(s: string): string {
  return s
    .toLowerCase()
    .replace(/[^一-龥a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Build a search query from a track */
function buildQuery(track: Track): string {
  return `${norm(track.title)} ${norm(track.artist)}`
}

/** Fuse.js config — tune weights to match by title first, then artist */
const fuseOptions: IFuseOptions<Track> = {
  keys: [
    { name: 'title',  weight: 0.6 },
    { name: 'artist', weight: 0.3 },
    { name: 'album',  weight: 0.1 },
  ],
  includeScore:      true,
  threshold:         0.6,     // permissive; we filter with MATCH_THRESHOLD below
  ignoreLocation:    true,
  useExtendedSearch: false,
}

/**
 * Attempt to find `source` on `targetClient`.
 * Returns a MatchResult with status 'matched' or 'not_found'.
 */
export async function matchTrack(
  source: Track,
  targetClient: MusicPlatformClient,
): Promise<MatchResult> {
  let candidates: Track[] = []

  try {
    candidates = await targetClient.searchTrack(buildQuery(source), SEARCH_LIMIT)
  } catch (err) {
    console.error(`[matcher] search failed for "${source.title}":`, err)
    return { source, status: 'not_found', confidence: 0 }
  }

  if (candidates.length === 0) {
    return { source, status: 'not_found', confidence: 0 }
  }

  // Re-rank with Fuse
  const fuse   = new Fuse(candidates, fuseOptions)
  const needle = { title: norm(source.title), artist: norm(source.artist) }

  // Search by title + artist separately and combine
  const byTitle  = fuse.search(needle.title)
  const byArtist = fuse.search(needle.artist)

  // Merge: keep lowest score per item
  const scoreMap = new Map<string, { item: Track; score: number }>()
  for (const r of [...byTitle, ...byArtist]) {
    const existing = scoreMap.get(r.item.id)
    const score    = r.score ?? 1
    if (!existing || score < existing.score) {
      scoreMap.set(r.item.id, { item: r.item, score })
    }
  }

  const ranked = Array.from(scoreMap.values()).sort((a, b) => a.score - b.score)

  if (ranked.length === 0 || ranked[0].score > MATCH_THRESHOLD) {
    return {
      source,
      status:       'not_found',
      confidence:   ranked[0] ? 1 - ranked[0].score : 0,
      alternatives: candidates.slice(0, 3),
    }
  }

  const best = ranked[0]
  return {
    source,
    matched:      best.item,
    status:       'matched',
    confidence:   parseFloat((1 - best.score).toFixed(3)),
    alternatives: ranked.slice(1, 4).map(r => r.item),
  }
}

/**
 * Match an entire list of tracks with an optional per-track delay
 * (to avoid rate-limiting).
 */
export async function matchAllTracks(
  tracks:        Track[],
  targetClient:  MusicPlatformClient,
  delayMs:       number = 200,
  onProgress?:   (completed: number, total: number, result: MatchResult) => void,
): Promise<MatchResult[]> {
  const results: MatchResult[] = []

  for (let i = 0; i < tracks.length; i++) {
    const result = await matchTrack(tracks[i], targetClient)
    results.push(result)
    onProgress?.(i + 1, tracks.length, result)

    if (delayMs > 0 && i < tracks.length - 1) {
      await new Promise(r => setTimeout(r, delayMs))
    }
  }

  return results
}
