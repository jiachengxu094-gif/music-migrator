// ─────────────────────────────────────────────────────────────────
//  Platform factory
//  Pass optional per-user cookie so each user's session is isolated.
// ─────────────────────────────────────────────────────────────────

import { KugouClient }   from './kugou'
import { QQMusicClient } from './qq'
import type { MusicPlatformClient } from './base'
import type { Platform } from '@/types/music'

export function getClient(platform: Platform, cookie?: string): MusicPlatformClient {
  switch (platform) {
    case 'kugou': return new KugouClient(cookie)
    case 'qq':    return new QQMusicClient(cookie)
  }
}

export type { MusicPlatformClient }
export { KugouClient, QQMusicClient }
