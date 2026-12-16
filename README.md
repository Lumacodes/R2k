# R2k · Rome to Kolkata

> **Budget-first Kolkata travel planner, place hunter, and live companion** — powered by Fine-tuned LLM Model -> [shewiser/R2k](https://huggingface.co/shewiser/R2k) and Open-Meteo live weather.

![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?style=flat-square&logo=nodedotjs&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-7860-2496ED?style=flat-square&logo=docker&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-Installable-C84B31?style=flat-square)

---

## Architecture

```text
┌──────────────────────────────────────────────────────────┐
│  Client (React 18 · Vite 6 · Tailwind v4 · PWA)          │
│  ├─ State & Auth: AppStateContext + Bearer token         │
│  ├─ Discovery:    Leaflet map + curated/API place merge  │
│  └─ Checkout:     Razorpay Standard Web Checkout modal   │
└───────────────────────────┬──────────────────────────────┘
                            │ HTTPS / JSON (/api/*)
┌───────────────────────────▼──────────────────────────────┐
│  Server (Node 22 · Express 5 · esbuild bundle)           │
│  ├─ Static SPA:   Serves frontend/dist in production     │
│  ├─ Auth & Pass:  /api/auth/*, /api/membership/*         │
│  ├─ Catalog/Trip: /api/places, /api/itineraries/*        │
│  ├─ Payments:     /api/create-order, /api/verify-payment │
│  └─ Realtime:     /api/events (SSE), Pair Travel         │
└──────────────────────────────────────────────────────────┘
```

## Key Modules

- **`frontend/src/data/catalog.ts`** — Curated Kolkata catalog + `mergeWithApiPlaces` (deduplicates by name and image URL).
- **`frontend/src/screens/BookingsScreen.tsx`** — Pre-booking cost breakdown (member discount + coin redemption) wired to Razorpay Standard Checkout.
- **`backend/src/wego-server.ts`** — Express 5 server, auth routes, SSE hub, LLM chat proxy, and static SPA fallback.
- **`backend/src/backend/razorpayRoutes.ts`** — Razorpay order creation (`amount >= 100` paise) and constant-time HMAC-SHA256 signature verification (`crypto.timingSafeEqual`).

## API Surface

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/health` | Service health check (used by Render) |
| `POST` | `/api/auth/signup`, `/api/auth/login`, `/api/auth/logout` | Account creation, login, token revocation |
| `GET` | `/api/places`, `/api/prices` | Place catalog and verified local price references |
| `POST` | `/api/itineraries/generate` | Weather- and budget-aware itinerary generation |
| `POST` | `/api/create-order` | Create Razorpay order (`{ amount, currency, receipt }`) |
| `POST` | `/api/verify-payment` | Verify `HMAC-SHA256(order_id\|payment_id, secret)` |
| `POST` | `/api/bookings` | Persist confirmed booking after payment verification |

## Local Development

```bash
# 1. Backend (http://0.0.0.0:3001)
cd backend
npm install --legacy-peer-deps
npm run dev

# 2. Frontend (https://localhost:5174, proxies /api -> localhost:3001)
cd frontend
npm install
npm run dev
```

For local Razorpay testing, set `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in `backend/.env`, and `VITE_RAZORPAY_KEY_ID` in `frontend/.env` (`.env` files are gitignored).

## Environment Variables

| Variable | Scope | Required | Description |
|---|---|---|---|
| `RAZORPAY_KEY_ID` | Server | Yes (payments) | Razorpay Key ID; also returned by `/api/create-order` for Docker builds |
| `RAZORPAY_KEY_SECRET` | Server | Yes (payments) | Razorpay Key Secret for order creation & HMAC verification |
| `PORT` | Server | No | `3001` locally, `7860` in Docker / Render |
| `HF_TOKEN` | Server | No | Hugging Face Inference token for LLM scoring/chat |
| `LLM_MODEL` | Server | No | Override remote model (defaults to `Qwen/Qwen2.5-7B-Instruct`) |
| `LLM_API_URL` / `LLM_API_KEY` | Server | No | OpenAI-compatible inference endpoint |

## Production Build & Deployment

The root `Dockerfile` performs a multi-stage build (`frontend` Vite bundle → `backend` esbuild bundle) and serves both on port `7860` (`NODE_ENV=production`, `FRONTEND_DIST_DIR=/app/frontend/dist`). `render.yaml` configures Render deployment with `/api/health` health checks.

## License & Usage Notice

All rights reserved. This codebase is proprietary and is **not** intended for free distribution. Using, copying, or deploying this software without explicit permission from the author is prohibited.
