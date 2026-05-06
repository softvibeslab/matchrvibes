# LeadMatch - Product Requirements Document

## Overview
LeadMatch is a premium real estate broker mobile app (Expo) that uses Tinder-style swipe mechanics to let brokers "match" with qualified leads (prospective buyers) instead of romantic partners.

## Brand & Identity
- **App name**: LeadMatch
- **Tagline**: "Matches que mueven tu pipeline"
- **Visual style**: Premium real estate (deep navy + crisp white + emerald green + gold accents)
- **Typography**: Outfit (headings) + Manrope (body)
- **No login**: Direct demo access

## Core Flows

### 1. Home / Swipe Cards (`(tabs)/index.tsx`)
- Stack of swipeable cards (top + 2 visible behind)
- Each card displays: hero photo (property/lead), avatar, name+age, score (color-coded), urgency badge, source pill, budget range, location, property type, score progress bar
- Gestures: drag left → dislike, drag right → like, drag up → super like
- LIKE/NOPE stamp overlays animate during drag
- 3 action buttons (Dislike, Super Like, Like) below stack
- Tap card → opens detail modal

### 2. Lead Detail (`/lead/[id]`)
- Photo gallery (horizontal pagination)
- Score ring + urgency floating overlays
- Identity card, budget hero, zones chips, bio
- **AI Analysis Panel** (Bloomberg-terminal aesthetic):
  - Intent meter (0-100 with cold/warm/hot scale)
  - Executive Summary
  - Strengths (green dots)
  - Objections (orange dots)
  - Recommendations (gold dots)
- Sticky bottom bar: Schedule call, Message, Like

### 3. Matches (`(tabs)/matches.tsx`)
- 2-column grid of match cards with photo, score badge, super-like ribbon, budget, zone

### 4. Chats (`(tabs)/chats.tsx`)
- List of conversations with avatar, last message, time, score chip

### 5. Chat Conversation (`/chat/[id]`)
- Message bubbles (broker = navy / lead = white)
- AI Suggestions horizontal scroll above input (5 contextual canned messages)
- Auto-reply from lead after broker sends a message

### 6. Filters (`/filters`)
- Budget range pills, property type, urgency, zones, source, min score selector

### 7. Dashboard (`(tabs)/dashboard.tsx`)
- Hero conversion card (gradient navy)
- Stat grid (week swipes, total leads, super likes, dislikes)
- 7-day activity bar chart
- Hottest leads list

### 8. Language (`/language`)
- Toggles between es / en / fr / de (full translations)

## Backend (FastAPI + MongoDB)

### Endpoints (all under `/api`)
- `POST /seed` - idempotent seed of 14 leads
- `POST /reset` - clears swipes/matches/messages
- `POST /hard_reset` - wipes & reseeds
- `GET /leads?exclude_swiped=true` - feed
- `GET /leads/{id}` - single lead
- `POST /swipes` - record swipe; returns matched & match_id
- `GET /matches` - list with embedded leads
- `GET /matches/{id}` - single match
- `GET /chats/{match_id}` - messages
- `POST /chats/{match_id}/messages` - send message + auto-reply
- `GET /chats/{match_id}/suggestions` - AI suggestions (mock)
- `GET /dashboard` - aggregated stats

### Data
- 14 realistic Mexican/Latin leads with varied scores (64-96), urgency, budget ($900K - $20M), property types, sources, AI analysis sections.

## Tech Stack
- **Frontend**: Expo SDK 54, expo-router (file-based), react-native-reanimated 4 + gesture-handler (modern Gesture API), expo-linear-gradient, expo-blur, expo-google-fonts (Outfit, Manrope), @expo/vector-icons (Ionicons)
- **Backend**: FastAPI + Motor (async MongoDB) + Pydantic v2

## Smart Business Enhancement
The premium **AI Analysis Panel** with intent-level meter and tailored sales recommendations is the key revenue lever — it positions LeadMatch above generic CRMs by providing actionable per-lead intelligence that helps brokers close more deals (justifying a higher SaaS tier).

## Iteration 2 — Live AI + Monetization + Notifications

### Real Gemini 3 Flash Integration (replaces mock for AI)
- `EMERGENT_LLM_KEY` configured in `/app/backend/.env`
- `POST /api/leads/{id}/refresh_ai_analysis` regenerates analysis via Gemini 3 Flash; persists to MongoDB
- `GET /api/chats/{match_id}/suggestions` now Gemini-generated (with template fallback if API down)
- Frontend: refresh button on AI panel; live "GEMINI" badge swaps in once regenerated

### Filter Persistence
- React FilterContext (`/src/filterStore.ts`) stores filters across screens
- Home screen sends filters as query params to `GET /api/leads?...`
- Filters icon shows gold dot when filters active
- Backend supports: `budget_min`, `budget_max`, `min_score`, `urgencies`, `property_types`, `zones`, `sources` (CSV)

### Boost / Spotlight (mock monetization)
- Tiers: Spotlight $29 (24h, 2x), Premium $59 (7d, 3.5x), Elite $99 (30d, 6x)
- `POST /api/leads/{id}/boost` activates; `GET /api/boost/active` lists
- New `/boost/[id]` modal screen with tier cards + success state
- Dashboard surfaces "Boosts activos" with tier color, multiplier, USD price, time-remaining pill
- **MOCKED**: no real payment processing; activation only writes to MongoDB

### Notifications (in-app banner + push registration)
- `GET /api/notifications/hot_leads?min_score=90` returns unswiped, undismissed high-score leads
- React `NotificationProvider` polls every 25s; banner appears in Tabs layout
- Banner shows lead avatar, score, zone, "Ver lead" + close
- `POST /api/notifications/dismiss` persists per-lead seen marker; close button snoozes 5 min
- Native: registers Expo push token via `expo-notifications` + `expo-device`; sends to `/api/notifications/register_push` for production push delivery (no real EAS push delivery configured yet)


## Demo / Test Notes
- No authentication required (demo flow)
- Backend auto-seeds 14 leads on first run
- POST /api/reset clears interactions but keeps leads
- Match probability tied to lead score (high-score leads match more often). SuperLike always matches.
