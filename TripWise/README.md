# TripWise — Plan Smarter. Travel Better.

A complete, production-style Web Technology mini-project built with **HTML5, CSS3, Vanilla JavaScript (ES6+), Node.js, Express.js, and PostgreSQL**.

TripWise combines travel destination discovery, deterministic rule-based day-wise itinerary planning, explainable hotel comparison, simulated hotel booking with ACID database transactions, live budget optimization with Chart.js, interactive Leaflet maps, group trip sharing & voting, and travel readiness checklists in one responsive web application.

---

## 1. Project Introduction

Planning a trip typically requires switching between multiple disconnected tools—search engines for attractions, booking portals for stays, spreadsheets for budgets, and chat threads for group consensus. **TripWise** unifies the entire travel-planning lifecycle into one calm, responsive platform powered by a normalized PostgreSQL database and modular REST APIs.

---

## 2. Problem Statement

Travellers (especially students and budget-conscious explorers) struggle to:
- Organize destination research into realistic day-wise schedules without repeating places or exceeding daily time/budget limits.
- Understand *why* one hotel is recommended over another beyond opaque star ratings.
- Track total trip expenditure across accommodation, food, transport, activities, and contingencies in real time.
- Coordinate hotel and attraction preferences when planning trips with friends.

---

## 3. Objectives

1. Provide a clean, responsive discovery experience for Indian and international destinations.
2. Generate personalized day-wise itineraries (Morning / Afternoon / Evening) using a transparent rule-based scheduler.
3. Rank and compare up to three hotels side by side using an explainable weighted Match Score (`0–100`).
4. Deliver live budget calculations, interactive Doughnut & Bar charts, over-budget alerts, and lower-cost stay suggestions.
5. Plot destinations, attractions, hotels, and itinerary stops on interactive OpenStreetMap/Leaflet maps.
6. Support secure user authentication (`bcrypt` + JWT cookies/headers), personal trip dashboards, simulated hotel bookings with double-booking prevention, wishlists, checklists, and shareable group voting links.

---

## 4. Technologies Used

### Frontend (Vanilla Web Stack)
- **HTML5 & CSS3** (Custom design system with CSS Grid, Flexbox, and responsive breakpoints tested at 375px, 425px, 768px, 1024px, and 1440px)
- **Vanilla JavaScript (ES6+)** with modular files (`api.js`, `main.js`, `auth.js`, `destinations.js`, `planner.js`, `hotels.js`, `budget.js`, `map.js`, `trips.js`)
- **Fetch API** (`async/await`) with cookie & Bearer token support
- **Leaflet.js** + OpenStreetMap tiles for interactive travel maps
- **Chart.js** for live expense distribution & daily spending charts
- **Lucide Icons** + **Plus Jakarta Sans** & **Inter** typography

### Backend & Database
- **Node.js & Express.js** (modular REST API architecture)
- **PostgreSQL** via `node-postgres` (`pg`) — compatible with Supabase, Neon, Render, or local PostgreSQL
- **Embedded Dev Fallback (`@electric-sql/pglite`)** — genuine PostgreSQL compiled to WebAssembly when `DB_MODE=embedded` is selected for zero-setup student evaluation
- **bcrypt** for password hashing
- **jsonwebtoken (JWT)** & **cookie-parser** for authentication
- **helmet**, **cors**, **morgan**, **express-rate-limit**, **dotenv**

---

## 5. Features

- **Full-Screen Scenic Hero & Animated Search Panel** (`index.html`)
- **Destination Discovery & Details** (`destinations.html`, `destination-details.html`): Search with autocomplete suggestions, country/budget/interest filters, sorting, interactive maps, local currency & seasonal info, demo ratings, and traveller reviews.
- **Smart Trip Planner** (`planner.html`): Rule-based itinerary generator matching interests, travel style, activity pace (`relaxed`/`moderate`/`packed`), duration, and daily budget. Supports adding, editing, removing, reordering stops, regenerating single days, and saving to PostgreSQL.
- **Hotel Discovery, Match Score & Comparison** (`stays.html`, `hotel-details.html`):
  - Explainable Match Score: `0.40 × Budget Fit + 0.25 × Amenities Match + 0.20 × Rating Score + 0.15 × Location Proximity`
  - Up to 3-hotel side-by-side comparison table
- **Simulated Hotel Booking Engine** (`hotel-details.html`): Room capacity check, server-side price + 12% simulated tax recalculation, ACID database transactions preventing overlapping double-bookings, unique booking reference, and booking cancellation.
- **Smart Budget Optimizer** (`budget.html`): Instant recalculation across 7 expense categories, Doughnut & Bar Chart.js charts, over-budget warning, and cheaper hotel recommendations queried from PostgreSQL.
- **My Trips Dashboard, Checklist & Group Sharing** (`my-trips.html`, `shared-trip.html`): Manage upcoming/completed trips, duplicate/delete/print summaries, track Travel Readiness Checklist progress in PostgreSQL, generate unique share links, and vote on hotels & attractions.

---

## 6. Architecture

Frontend and backend are cleanly separated so they can run and deploy independently (e.g., Frontend on Vercel/Netlify, Backend on Render, Database on Supabase/Neon).

```text
TripWise/
├── frontend/                  # Independent static HTML/CSS/JS app (port 3000)
│   ├── *.html                 # 12 semantic pages (index, destinations, planner, stays, budget, my-trips, etc.)
│   ├── css/                   # style.css, components.css, responsive.css
│   ├── js/                    # Modular ES6+ scripts communicating via Fetch API
│   └── server.js              # Lightweight standalone static server
└── backend/                   # Express.js REST API (port 5000)
    ├── migrations/001_init.sql
    ├── seeds/001_seed.sql
    ├── src/
    │   ├── config/            # env.js & db.js (pg Pool + embedded PGlite mode)
    │   ├── middleware/        # auth.js & errorHandler.js
    │   ├── validators/        # requestValidators.js
    │   ├── services/          # itineraryService.js, hotelMatchService.js, budgetService.js
    │   ├── controllers/       # Modular route handlers
    │   ├── routes/            # REST endpoints
    │   └── server.js
    └── tests/api.test.js      # Automated integration test suite
```

### REST API Endpoints
- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Destinations:** `GET /api/destinations`, `GET /api/destinations/:id`, `GET /api/destinations/:id/attractions`, `POST /api/destinations/:id/reviews`
- **Hotels:** `GET /api/hotels`, `GET /api/hotels/search`, `GET /api/hotels/:id`, `POST /api/hotels/compare`
- **Trips & Itineraries:** `GET /api/trips`, `POST /api/trips`, `GET /api/trips/:id`, `PUT /api/trips/:id`, `DELETE /api/trips/:id`, `POST /api/trips/:id/duplicate`, `POST /api/trips/:id/generate-itinerary`, `GET /api/trips/:id/itinerary`, `POST /api/itinerary-items`, `PUT /api/itinerary-items/:id`, `DELETE /api/itinerary-items/:id`
- **Budget:** `POST /api/budget/calculate`
- **Bookings (Demo):** `POST /api/bookings`, `GET /api/bookings`, `GET /api/bookings/:id`, `PATCH /api/bookings/:id/cancel`
- **Wishlist:** `GET /api/wishlist`, `POST /api/wishlist`, `DELETE /api/wishlist/:id`
- **Group Sharing, Voting & Checklist:** `POST /api/trips/:id/share`, `GET /api/trips/shared/:shareCode`, `POST /api/trips/:id/votes`, `GET /api/trips/:id/votes`, `GET /api/trips/:id/checklist`, `PUT /api/trips/:id/checklist`

---

## 7. Database Design (13 Normalized PostgreSQL Tables)

Defined in `backend/migrations/001_init.sql`:
1. `users` — Account details and `bcrypt` password hashes
2. `destinations` — 13 seeded destinations (Mysuru, Coorg, Bengaluru, Goa, Ooty, Manali, Jaipur, Munnar, Kashmir, Bali, Santorini, Switzerland, Tokyo)
3. `attractions` — 65 attractions linked via `destination_id` FK
4. `hotels` — 39 demo hotels linked via `destination_id` FK
5. `rooms` — 117 room inventory records linked via `hotel_id` FK
6. `trips` — User-saved trips (`user_id` FK, `destination_id` FK, `selected_hotel_id` FK, `budget_breakdown` JSONB, `share_code`)
7. `itinerary_items` — Day-wise activities (`trip_id` FK, `attraction_id` FK)
8. `bookings` — Simulated bookings (`user_id`, `hotel_id`, `room_id` FKs)
9. `wishlists` — Saved destinations/hotels (`user_id` FK + partial unique indexes)
10. `reviews` — Destination/hotel reviews
11. `trip_members` — Shared trip participants
12. `trip_votes` — Group voting tally for hotels and attractions
13. `readiness_checklists` — Per-trip checklist completion items

---

## 8. Installation Instructions

### Prerequisites
- Node.js v18+ and npm
- PostgreSQL 14+ (local, Supabase, or Neon) — *or use `DB_MODE=embedded` in `.env` for instant local evaluation without installing PostgreSQL*

### Setup Steps
1. Install backend dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   Edit `backend/.env`:
   - For external/local PostgreSQL: set `DB_MODE=postgres` and `DATABASE_URL=postgresql://user:password@host:5432/tripwise`
   - For zero-setup embedded PostgreSQL (PGlite): set `DB_MODE=embedded`
   - Set a strong `JWT_SECRET`
3. Run database migrations & seed demonstration data:
   ```bash
   npm run migrate
   npm run seed
   ```

---

## 9. How to Run

Start the **Backend API** (Terminal 1):
```bash
cd backend
npm run dev
# Runs at http://localhost:5000
```

Start the **Frontend** (Terminal 2):
```bash
cd frontend
npm start
# Runs at http://localhost:3000
```

Open `http://localhost:3000` in your browser.

### Demo Login Credentials
- **Email:** `demo@tripwise.app`
- **Password:** `TripWise@2026`
*(There is also a one-click **"Fill Demo Credentials"** button on `login.html`.)*

### Run Automated API Integration Tests
```bash
cd backend
npm test
```

---

## 10. Limitations & Future Enhancements

- **Demonstration Data:** All hotel prices, room counts, and destination ratings are seeded demonstration data—no live hotel GDS or payment gateway is connected.
- **Weather:** Live weather is only displayed when `OPENWEATHER_API_KEY` is configured in `backend/.env`; otherwise seasonal travel guidance from the database is shown.
- **Route Optimization:** Map itinerary polylines show stop sequence order rather than turn-by-turn road routing.
- **Future Enhancements:** Live flight/train fare API integration, real-time collaborative WebSocket trip editing, PDF itinerary export, and multi-currency live FX conversion.
