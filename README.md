---
title: R2k · Rome 2 Kolkata
emoji: 🚊
colorFrom: red
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
---

# R2k · Rome to Kolkata

Budget-first Kolkata travel planner, place hunter, and live companion powered by the [shewiser/R2k](https://huggingface.co/shewiser/R2k) travel LLM and Open-Meteo live weather.

## Features
- **Trip Planner & Discover Map**: Curated Greater Kolkata places with budget/duration/rain-safe filtering, Leaflet map view, and live weather-aware itinerary generation.
- **Bookings & Razorpay Checkout**: Hotel & heritage trail reservations with Razorpay Standard Web Checkout (`POST /api/create-order`, `POST /api/verify-payment` with HMAC-SHA256 verification).
- **Accounts & Rewards**: Email sign-in & sign-up (`/api/auth/login`, `/api/auth/signup`), R2K Pass membership credits, and travel coin redemptions.
- **Pair & Group Travel**: Live companion meetup radar and shared trip workspaces.
- **Installable PWA**: Configured with `site.webmanifest`, service worker (`sw.js`), and R2K tram-ticket icons for mobile home-screen installation.

## Tech Stack
- **Frontend**: React 18, TypeScript, Vite 6, Tailwind CSS v4, Leaflet, Framer Motion
- **Backend**: Node.js 22, Express 5, esbuild, Razorpay Node SDK

## Local Development

```bash
# 1. Start the backend API (port 3001)
cd backend
npm install --legacy-peer-deps
npm run dev

# 2. Start the frontend dev server (port 5174)
cd frontend
npm install
npm run dev
```

For local Razorpay testing, create `backend/.env` (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`) and `frontend/.env` (`VITE_RAZORPAY_KEY_ID`). `.env` files are gitignored.

## Environment Variables

### Razorpay Payments (Required for Bookings Checkout)
- `RAZORPAY_KEY_ID` — Razorpay Key ID (set in Render / Space environment settings)
- `RAZORPAY_KEY_SECRET` — Razorpay Key Secret (server-side only; never exposed to frontend)

### Optional AI & Server Settings
- `HF_TOKEN` — Hugging Face Inference token for cloud LLM scoring & chat (falls back cleanly to deterministic ranking if unset)
- `LLM_MODEL` — Override remote model ID (defaults to `Qwen/Qwen2.5-7B-Instruct` when `HF_TOKEN` is set)
- `LLM_API_URL` / `LLM_API_KEY` — Any OpenAI-compatible inference endpoint
- `PORT` — Server port (defaults to `3001` locally, `7860` in Docker / Render)

## Deployment
- **Render / Docker**: Uses the root `Dockerfile` and `render.yaml` (`healthCheckPath: /api/health`, port `7860`). Add `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` in your Render service's **Environment** tab.
