# Zayro Studio

Community hub and web portal for **@bloxd-ZayroYT** (`ZayroBangladeshYT`), built with React 19, TypeScript, Tailwind CSS v4, Express, WebSockets (`ws`), and Firebase (Authentication + Firestore user profile memory).

## Project Structure

- `server.ts` — Express API server, WebSocket real-time hub (`/ws`), binary pack upload/download (`200 MB` max), auth (`scrypt` password hashing + HMAC tokens), real-time Giveaway Spin Wheel, Wiki & Admin approval workflows, and Owner-only source ZIP export.
- `src/App.tsx` — Main application shell, navigation, real-time WebSocket client, and notifications drawer wiring.
- `src/context/AuthContext.tsx` — In-memory session state, API fetch helper, trophy/XP tracking, and optional Firebase Google profile memory sync.
- `src/components/EntryAuthGate.tsx` — Sign In, unique Display Name + Username Sign Up, and Owner password setup.
- `src/components/PostsSection.tsx` — Community feed (10-minute cooldown for members; instant for Zayro & Admins).
- `src/components/YouTubeSection.tsx` — YouTube showcase & embed player (approval-gated for members; instant for Zayro & Admins).
- `src/components/ChatSection.tsx` — Official Lounge group, custom groups, and private 1-to-1 DMs with reactions and photo sharing.
- `src/components/ResourcesSection.tsx` — Mods, Schematics & Texture Packs hub with up to `200 MB` direct web file upload & download.
- `src/components/GamesSection.tsx` — Embedded Bloxd.io frame + custom HTML5 Canvas mini-game (*Voxel Dash*) and live leaderboard.
- `src/components/GiveawaySection.tsx` — Real-time Spin Wheel Giveaway controlled strictly by `ZayroBangladeshYT`.
- `src/components/WikiSection.tsx` — Searchable community Wiki & Guides with approval workflow.
- `src/components/NotificationsPanel.tsx` — Real-time permission request & rank notification drawer.
- `src/components/AdminPanelSection.tsx` — Zayro & Admin control center (approvals, custom ranks, member directory, full code export).
- `src/components/ProfileModal.tsx` — Profile editor, avatar upload, trophies, stats, and Firebase Cloud Backup link.
- `src/components/AdminBadgeIcon.tsx` — Golden Crown (`ZayroBangladeshYT`) and Shield (`Admin`) badges.
- `firestore.rules` & `firebase-blueprint.json` — Firestore security rules and schema.

## Hosting Requirement (Important)

Zayro Studio uses a **Node.js Express + WebSocket (`ws`) backend** (`server.ts`) and local `.data/` storage for logins, live chat, 200 MB pack uploads, Giveaway Spin Wheel, and Wiki articles.

- **Do NOT deploy as static-only on Vercel or Netlify** (static hosting only serves `dist/` HTML/CSS/JS and does not run `server.ts`, causing `/api/auth/login` 404 errors).
- **Recommended free Node.js hosts** (Render Web Service, Railway, Koyeb, Fly.io, or a VPS):
  - **Build Command**: `npm install && npm run build`
  - **Start Command**: `NODE_ENV=production npm start`
  - **Recommended Environment Variables**:
    - `ZAYRO_ADMIN_PASSWORD`: Owner login password for `ZayroBangladeshYT`
    - `SESSION_SECRET`: Fixed random secret so logins remain valid across restarts
    - `UPSTASH_REDIS_REST_URL` & `UPSTASH_REDIS_REST_TOKEN`: Free Upstash Redis REST credentials so all accounts, posts, chats, giveaway state, and wiki articles survive Render Free Tier restarts/sleep
  - **Keep-Alive Health Check**: `GET /api/health` returns server & persistence status (can be pinged every 10 minutes by UptimeRobot).
  - **Owner Backup & Restore**: `ZayroBangladeshYT` can also download or restore full JSON backups inside **Admin Panel**.

## Run & Edit Locally

1. **Install dependencies** (requires Node.js 20+):
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env` and optionally set `ZAYRO_ADMIN_PASSWORD` (if left blank, `ZayroBangladeshYT` can claim and set the owner password directly in the UI on first run).

3. **Start development server** (runs Express + Vite + WebSockets on port `3000`):
   ```bash
   npm run dev
   ```

4. **Type-check and build for production**:
   ```bash
   npm run lint
   npm run build
   NODE_ENV=production npm start
   ```
