# 🎵 Music Migrator — Kugou ↔ QQ Music

A Next.js web app that transfers playlist metadata between **Kugou Music** and **QQ Music**.  
No manual cookie hunting needed — just scan a QR code with your phone and go.

---

## Features

- 📱 **QR Code Login** — scan with your Kugou / QQ Music app, no passwords stored
- 🔄 **Bidirectional** — transfer Kugou → QQ Music or QQ Music → Kugou in one click
- 🎯 **Fuzzy matching** — finds the same song even if the title is slightly different
- 📊 **Live progress** — real-time per-track match status while migrating
- 🔒 **Per-user sessions** — each visitor has their own encrypted session, fully isolated

---

## Quick Start

```bash
# 1. Install dependencies
cd music-migrator
npm install

# 2. Set up environment
cp .env.example .env.local
# → Only SESSION_SECRET is required (see below)

# 3. Run
npm run dev
# → open http://localhost:3000
```

---

## Environment Variables (`.env.local`)

Only **one variable is required** to run the app:

| Variable | Required | Description |
|---|---|---|
| `SESSION_SECRET` | ✅ Yes | Random 32+ character string to encrypt user sessions |
| `SEARCH_DELAY_MS` | No | Delay (ms) between search calls, default `200` |

Generate a secure secret with:
```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> **No cookies needed!** Users log in by scanning a QR code inside the app.  
> `KUGOU_COOKIE` / `QQ_COOKIE` are no longer required.

---

## How to Use

1. Open the app → you land on the **Login** page
2. Open your **Kugou Music app** on your phone → tap Scan → scan the left QR code
3. Open your **QQ Music app** on your phone → tap Scan → scan the right QR code
4. Both cards turn green ✅ → click **Start Migrating**
5. Select a source playlist, name the new playlist, click **Start Migration**
6. Watch the live progress — matched songs get added to a new playlist on the target platform

---

## Project Structure

```
src/
├── types/
│   └── music.ts                   ← All shared TypeScript types + STATUS_LABELS
│
├── lib/
│   ├── auth/
│   │   ├── kugou-qr.ts            ← Kugou QR login: generate → poll → session
│   │   └── qq-qr.ts               ← QQ Music QR login: ptqrshow → ptqrlogin → session
│   ├── session.ts                 ← iron-session config (encrypted cookie)
│   ├── platforms/
│   │   ├── base.ts                ← MusicPlatformClient interface
│   │   ├── kugou.ts               ← Kugou adapter  ← plug SDK here
│   │   ├── qq.ts                  ← QQ Music adapter ← plug SDK here
│   │   └── index.ts               ← getClient(platform, cookie) factory
│   ├── matcher.ts                 ← Fuse.js fuzzy title+artist scoring
│   └── migrator.ts                ← Async job pipeline + in-memory job store
│
├── app/
│   ├── login/page.tsx             ← QR login page (two side-by-side cards)
│   ├── page.tsx                   ← Main migration UI (auth-guarded)
│   └── api/
│       ├── auth/
│       │   ├── kugou/qrcode/      ← GET  — generate Kugou QR image
│       │   ├── kugou/poll/        ← GET  — poll Kugou scan + save session
│       │   ├── qq/qrcode/         ← GET  — generate QQ Music QR image
│       │   ├── qq/poll/           ← GET  — poll QQ scan + save session
│       │   ├── status/            ← GET  — who is currently logged in
│       │   └── logout/            ← POST — clear one or both sessions
│       ├── playlists/             ← GET  — fetch user's playlists
│       ├── tracks/                ← GET  — fetch tracks in a playlist
│       └── migrate/               ← POST — start job | GET — poll job status
│
└── components/
    ├── QRLoginCard.tsx            ← QR display + auto-poll (2s interval)
    ├── PlaylistPicker.tsx
    ├── MigrationProgress.tsx
    ├── ResultsTable.tsx
    └── PlatformBadge.tsx
```

---

## API Reference

### Auth

| Endpoint | Method | Description |
|---|---|---|
| `/api/auth/kugou/qrcode` | GET | Generate Kugou QR code image |
| `/api/auth/kugou/poll?sign=xxx` | GET | Poll Kugou scan status |
| `/api/auth/qq/qrcode` | GET | Generate QQ Music QR code image |
| `/api/auth/qq/poll?qrsig=xxx` | GET | Poll QQ Music scan status |
| `/api/auth/status` | GET | Returns `{ kugou: { loggedIn, nickname }, qq: { loggedIn, nickname } }` |
| `/api/auth/logout?platform=all` | POST | Clear session (kugou / qq / all) |

### Migration

| Endpoint | Method | Description |
|---|---|---|
| `/api/playlists?platform=kugou` | GET | List user's playlists |
| `/api/tracks?platform=qq&playlistId=xxx` | GET | List tracks in a playlist |
| `/api/migrate` | POST | Start a migration job |
| `/api/migrate?id=xxx` | GET | Poll job status |

**POST `/api/migrate` body:**
```json
{
  "sourcePlatform": "kugou",
  "targetPlatform": "qq",
  "sourcePlaylistId": "12345",
  "targetPlaylistName": "My Playlist (imported)"
}
```

---

## Deploying to Vercel

1. Push this repo to GitHub (make sure `.gitignore` excludes `node_modules/`)
2. Go to [vercel.com/new](https://vercel.com/new) → Import your repo → click **Deploy**
3. In your project → **Settings → Environment Variables**, add:
   - `SESSION_SECRET` = your 32-char random string
4. **Redeploy** — your app is live at `https://your-app.vercel.app`

> No other environment variables are needed. Users log in via QR code inside the app.

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Auth | QR Code login + iron-session (encrypted cookies) |
| Music SDK | `@s4p/music-api` (swappable) |
| Fuzzy Match | Fuse.js |
| Icons | Lucide React |
