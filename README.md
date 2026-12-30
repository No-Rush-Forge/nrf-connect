# NRF Connect — Frontend Application

**NRF Connect** is a video conferencing and client collaboration platform built for **NoRush Forge**. It supports peer-to-peer WebRTC meetings (targeted at 2–4 participants), native screen sharing, pre-join device checks, meeting history management, user profiles, and a centralized light/dark theme system.

## Tech Stack

- React 19 & TypeScript
- Vite
- Tailwind CSS v4 (tokens mapped exclusively to `src/styles/theme.css`)
- React Router DOM
- Lucide React
- Native WebRTC & browser MediaDevices APIs (`getUserMedia`, `getDisplayMedia`, `AudioContext`)

## Getting Started

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

Run unit tests for pure logic modules:

```bash
npx --yes tsx --test src/utils/meeting.utils.test.ts
npx --yes tsx --test src/utils/validation.utils.test.ts
```

## Centralized Theme Architecture

All application colours (light theme, dark theme, sidebar, semantic statuses, and live meeting room) live in one file:

```
src/styles/theme.css
```

`src/styles/global.css` binds Tailwind utility tokens exclusively to those CSS custom properties via `@theme inline`, so updating values inside `src/styles/theme.css` updates the entire interface immediately without editing individual components.

## Development Mock Mode vs. Production Backend

By default, `VITE_USE_MOCK_SERVICES=true` enables clearly labeled local development adapters so every page, form validation rule, meeting creation flow, pre-join lobby, and history view can be evaluated without external infrastructure.

Planned production integration points are isolated behind TypeScript contracts in `src/services/`:

| Service File | Planned Backend Responsibility |
| --- | --- |
| `src/services/auth.service.ts` | Supabase Auth (login, registration, sessions, password reset) |
| `src/services/user.service.ts` | Cloudflare Workers + Supabase PostgreSQL user profile records |
| `src/services/meeting.service.ts` | Cloudflare Workers REST API for meeting CRUD and history |
| `src/services/participant.service.ts` | Server-authorized host moderation controls |
| `src/services/signaling.service.ts` | Cloudflare Durable Objects WebSocket signaling |
| `src/services/chat.service.ts` | Cloudflare Durable Objects WebSocket room chat |
| `src/services/webrtc.service.ts` | Native browser peer-to-peer WebRTC (`2–4` participant mesh) |

Copy `.env.example` to `.env.local` and supply only **public** frontend values (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL`, `VITE_WS_SIGNALING_URL`). Never place service-role keys or private secrets in frontend environment variables.
