# 🎵 Music Migrator — Kugou ↔ QQ Music

A Next.js web app that transfers playlist metadata between **Kugou Music** and **QQ Music**.  
Built with Next.js 14, TypeScript, Tailwind CSS, and the `@s4p/music-api` SDK.

---

## Features

- 🔄 **Bidirectional** — transfer Kugou → QQ Music or QQ Music → Kugou in one click  
- 🎯 **Fuzzy matching** — Fuse.js re-ranks API search results by title + artist similarity  
- 📊 **Live progress** — real-time polling shows per-track match status  
- 🔌 **Swap-friendly adapters** — one file per platform; plug in any SDK without touching UI  
- 🎛️ **Filter & inspect** — view matched / not-found / alternatives for every track  

---

## Quick Start

```bash
# 1. Install dependencies
cd music-migrator
npm install

# 2. Configure credentials
cp .env.example .env.local
# → fill in KUGOU_COOKIE and QQ_COOKIE (see below)

# 3. Run in dev mode
npm run dev
# → open http://localhost:3000
```

---

## Environment Variables (`.env.local`)

| Variable | Description |
|---|---|
| `KUGOU_COOKIE` | Cookie string from Kugou Music web (for user playlist read) |
| `QQ_COOKIE` | Cookie string from QQ Music web |
| `SEARCH_DELAY_MS` | Delay (ms) between search calls to avoid rate-limiting (default: 200) |
| `HTTP_PROXY` | Optional proxy URL (e.g. `http://127.0.0.1:7890`) |

**How to get your cookies:**
1. Open the platform's website in Chrome/Edge
2. Log in
3. Open DevTools → Application → Cookies
4. Copy the full cookie string for that domain

---

## Project Structure

```
src/
├── types/
│   └── music.ts               ← All shared TypeScript types
│
├── lib/
│   ├── platforms/
│   │   ├── base.ts            ← MusicPlatformClient interface
│   │   ├── kugou.ts           ← Kugou adapter  ← EDIT THIS to plug in SDK
│   │   ├── qq.ts              ← QQ Music adapter ← EDIT THIS to plug in SDK
│   │   └── index.ts           ← Factory (getClient)
│   ├── matcher.ts             ← Fuzzy matching logic (Fuse.js)
│   └── migrator.ts            ← Job orchestrator + in-memory store
│
├── app/
│   ├── page.tsx               ← Main UI (form + live progress + results)
│   ├── layout.tsx
│   └── api/
│       ├── playlists/route.ts ← GET /api/playlists?platform=...
│       ├── tracks/route.ts    ← GET /api/tracks?platform=...&playlistId=...
│       └── migrate/route.ts   ← POST /api/migrate  |  GET /api/migrate?id=...
│
└── components/
    ├── PlatformBadge.tsx
    ├── PlaylistPicker.tsx
    ├── MigrationProgress.tsx
    └── ResultsTable.tsx
```

---

## API Reference

### `GET /api/playlists?platform=kugou|qq&userId=optional`
Returns the user's playlists for a given platform.

```json
{
  "playlists": [
    { "id": "12345", "name": "My Favorites", "trackCount": 128, "platform": "kugou" }
  ]
}
```

### `GET /api/tracks?platform=kugou|qq&playlistId=xxx`
Returns all tracks in a playlist.

### `POST /api/migrate`
Starts an async migration job. Returns immediately with job ID.

```json
// Request
{
  "sourcePlatform": "kugou",
  "targetPlatform": "qq",
  "sourcePlaylistId": "12345",
  "targetPlaylistName": "My Favorites (imported)"
}

// Response 202
{ "job": { "id": "uuid", "status": "fetching_source", ... } }
```

### `GET /api/migrate?id=<jobId>`
Poll job status. Status values: `fetching_source → matching → creating_playlist → completed | failed`

---

## Plugging In Your SDK

The adapter files are designed for easy replacement. Open `src/lib/platforms/kugou.ts` and find the `TODO` comments:

```typescript
// src/lib/platforms/kugou.ts

async getUserPlaylists(userId?: string): Promise<Playlist[]> {
  // TODO: Replace with real SDK call, e.g.:
  const data = await yourSdk.getUserPlaylists(userId)
  return data.map(p => ({ id: p.id, name: p.name, trackCount: p.count, platform: 'kugou' }))
}

async getPlaylistTracks(playlistId: string): Promise<Track[]> {
  // TODO: Replace with real SDK call
  const raw = await yourSdk.playlist('kugou', playlistId)
  return raw.map(toTrack)  // toTrack normalises the shape
}
```

The same pattern applies to `src/lib/platforms/qq.ts`.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Music SDK | `@s4p/music-api` (swappable) |
| Fuzzy Match | Fuse.js |
| Icons | Lucide React |
| IDs | uuid |
