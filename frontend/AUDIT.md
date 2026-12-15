# Phase 1: Repository & Product Audit

## 1. Existing Architecture Summary
- **Frontend (`artifacts/wego-kolkata`)**: React 18, TypeScript, Vite, Tailwind CSS v4, Radix UI, Lucide Icons, Leaflet, Recharts, Sonner. Mobile-only `max-w-[428px]` shell.
- **Backend (`artifacts/api-server/src/wego-server.ts`)**: Express 5 on port `3001` with in-memory store (`src/backend/store.ts`) and token auth (`src/backend/auth.ts`).
- **Implemented APIs**: `/api/health`, `/api/events` (SSE), `/api/auth/*`, `/api/me`, `/api/places`, `/api/guides`, `/api/products`, `/api/prices`, `/api/rewards/me`, `/api/safety/status`, `/api/safety/alerts`, `/api/chat`, `/api/admin/*`.
- **Missing / Incomplete APIs**: `/api/itineraries/generate`, `/api/trips/*` (Pair Travel), `/api/bookings/*`, `/api/membership/*`, `/api/rewards/earn` (called by old frontend but missing on server), `/api/route-insight`, `/api/route-geometry`.

## 2. Feature Classification
| Feature / Module | Classification | Action |
|---|---|---|
| Places & Coordinates (`places.ts`, `/api/places`) | **KEEP & IMPROVE** | Expand with Greater Kolkata (Sodepur, Barrackpore), verification status, opening hours, hidden-gem tags, and geospatial radius queries. |
| Fair Price Index (`/api/prices`) | **KEEP & IMPROVE** | Surface source, unit, confidence, and freshness; avoid labelling all high prices as fraud. |
| Interactive Map (`Leaflet`) | **KEEP & IMPROVE** | Rebuild as a clean, responsive `DiscoverMap` without hardcoded mock route lines. |
| Itinerary Planner | **IMPROVE** | Replace static/AI-chat planning with deterministic geospatial retrieval, ranking, route ordering, and budget/time validation. |
| Auth & User Profile | **KEEP & IMPROVE** | Reuse `/api/auth/*` and `/api/me`; add transparent travel preference profile & Pair Travel privacy settings. |
| Hotels & Packages (`hotels.ts`) | **MERGE & IMPROVE** | Merge into unified **Bookings** tab with hotel discovery, curated packages, and membership/coin eligibility. |
| Rewards Wallet | **MERGE & IMPROVE** | Move out of primary nav into **Profile**; design around server-side auditable ledger & merchant QR tokens. |
| Durga Puja & Audio Experiences | **KEEP (DEFER DEEP BUILD)** | Retain as structured discovery/cultural modules in **Discover** (no guide-rental or chatbot). |
| Brand Identity (WeGo logo, `favicon.svg`, `manifest.json`, splash) | **REMOVE** | Complete brand reset; replace with central `src/config/brand.ts` and neutral temporary UI. |
| Chatbot (`HelpChatScreen`, `/api/chat`, Parth) | **REMOVE** | Completely removed from UI and navigation. |
| Digital Booklet (`DigitalBookletScreen`, `BookletChatbot`) | **REMOVE** | Completely removed from UI and navigation. |
| Tour-Guide Rental (`guides.ts`, `/api/guides`) | **REMOVE** | Completely removed from user-facing application. |
| Souvenir E-commerce Tab (`SouvenirShopScreen`) | **DEFER / MERGE** | Removed as standalone e-commerce tab; local artisan/merchant offers move into Discover + Bookings merchant network. |
