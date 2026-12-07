<div align="center">

<img src="https://img.shields.io/badge/AutoFair-Civic%20Tech%20Platform-orange?style=for-the-badge&logo=rickshaw" alt="AutoFair" />

# 🛺 AutoFair — Auto-Rickshaw Fare Verification Platform

### *Empowering Mumbai commuters with transparent, verifiable auto-rickshaw fares*

[![Next.js](https://img.shields.io/badge/Next.js-16.2.4-black?style=flat-square&logo=nextdotjs)](https://nextjs.org)
[![React](https://img.shields.io/badge/React-19-61dafb?style=flat-square&logo=react)](https://react.dev)
[![Node.js](https://img.shields.io/badge/Node.js-18+-green?style=flat-square&logo=nodedotjs)](https://nodejs.org)
[![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%208-brightgreen?style=flat-square&logo=mongodb)](https://mongodb.com)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-blue?style=flat-square&logo=typescript)](https://typescriptlang.org)
[![Socket.io](https://img.shields.io/badge/Socket.io-4.8-black?style=flat-square&logo=socketdotio)](https://socket.io)
[![TailwindCSS](https://img.shields.io/badge/TailwindCSS-4-38bdf8?style=flat-square&logo=tailwindcss)](https://tailwindcss.com)

---

> **AutoFair** is a civic-tech web app and **Android app** that helps Mumbai auto-rickshaw passengers check whether they're being charged fairly. It finds your location instantly, measures the shortest road route with an A* search on a Mumbai road map, calculates the fare from the Mumbai tariff rules, reads the meter with a multi-stage OCR pipeline, and lets you file complaints with photo evidence or send an SOS — in English, Hindi or Marathi.

</div>

---

## 📋 Table of Contents

- [✨ Features](#-features)
- [🎨 Design & Navigation](#-design--navigation)
- [📷 Screenshots](#-screenshots)
- [🏛️ Architecture](#️-architecture)
- [🏗️ Tech Stack](#️-tech-stack)
- [📁 Project Structure](#-project-structure)
- [🚀 Getting Started](#-getting-started)
- [📱 Android App](#-android-app)
- [⚙️ Environment Variables](#️-environment-variables)
- [📡 API Reference](#-api-reference)
- [🗃️ Database Models](#️-database-models)
- [🖥️ Frontend Pages](#️-frontend-pages)
- [🔐 Authentication & Roles](#-authentication--roles)
- [🌐 Internationalisation](#-internationalisation)
- [🧪 Testing](#-testing)
- [🔌 Real-Time (Socket.io)](#-real-time-socketio)
- [📸 OCR Meter Scanning](#-ocr-meter-scanning)
- [🗺️ Maps & Geocoding](#️-maps--geocoding)
- [🛡️ Security](#️-security)
- [🗺️ Fare Calculation Logic](#️-fare-calculation-logic)
- [🤝 Contributing](#-contributing)

---

## ✨ Features

### 👤 User-Facing
| Feature | Description |
|---|---|
| 📍 **Instant location** | The pickup fills itself from the phone's last known position in under a second, then GPS sharpens it to ~25 m |
| 🔎 **Ride-hailing style place search** | Tap a box for *Use current location*, nearby places with distances and your recent places; type to search (nearest first) and press Enter to pick; swap pickup and drop-off |
| 🧮 **Fare Estimator** | The shortest road route is found with an **A\* search** on a Mumbai road map (one-way streets respected, no motorways or sea links) and drawn on the map; the fare is calculated from the Mumbai rules (base fare, per-km rate, night surcharge, waiting charge, toll). An optional GPS trip tracker can supply the distance instead |
| ✅ **Fare Verifier** | Compare the estimated fare with the meter reading and get a clear verdict: `fair`, `slightly_high`, `suspicious`, or `likely_overcharged`; when overcharged, file a complaint or read a polite script to the driver (EN/HI/MR) |
| 📷 **Meter Scanner** | Take a photo, scan live video, upload a photo, or type the reading. Digits are read on-device first, then by OCR.space (cloud), then by Tesseract.js (bundled in the app, works offline); the passenger can always confirm or correct the value |
| 📝 **Complaint Filing** | Submit fare or misconduct complaints with at least one category, the auto's plate number, and a description (all required in the form), plus up to 3 evidence images and an optional GPS location |
| 🚨 **SOS Alert** | Red SOS button in the same corner of every screen: sends GPS, battery level and a reason, notifies admins in real time and messages your emergency contact. With no internet it texts the contact by SMS and sends the alert automatically when the connection returns |
| 💬 **WhatsApp Sharing** | Share an estimate or a verification result as a pre-filled WhatsApp message |
| 📜 **Ride History** | View past complaint-linked rides in a timeline view |
| 👤 **Profile Management** | Update name, phone, language, and emergency contacts; deactivate your account |
| 🌐 **Multi-language** | Full UI in English, Hindi (हिंदी), and Marathi (मराठी) |
| 📱 **Android app** | The same app packaged with Capacitor: camera, GPS, secure login storage, offline meter reader, back button |

### 🔑 Admin Panel
| Feature | Description |
|---|---|
| 📊 **Dashboard & Analytics** | Total complaints, active SOS alerts, pending and resolved cases, daily trend and category breakdown charts |
| 📋 **Complaint Management** | View, filter, and update the status of all user complaints with admin notes |
| 🚨 **SOS Management** | Live list of SOS alerts with user info, GPS, battery, priority, and status updates |
| 🗺️ **Hotspot Map** | Incident grid showing SOS alerts and complaints plotted around central Mumbai, color-coded by type |
| 👥 **User Management** | View registered users with roles and account details |
| 🗃️ **Cleared Cases (Archive)** | Historical view of complaints marked as cleared |
| 🔔 **Live Alerts** | Toast and sound notification when a new SOS or complaint arrives (Socket.IO) |

---

## 🎨 Design & Navigation

A soft, minimal look: warm off-white background, white and charcoal rounded cards, one yellow accent, DM Sans, and red only for danger.
The navigation follows a few HMI rules: one main action, controls that stay in the same place, a label on every icon, and the emergency button always in view.

- **Bottom bar (phones):** Home · History · **Check fare** (the raised yellow button) · Complaints · Profile. On a computer the same five places are links in the top bar.
- **Top bar:** back arrow on inner screens, language switch, and **SOS**.
- **Fare check is one guided flow** with a step bar: **1 Route → 2 Meter → 3 Result**.
- Sign-out lives on the Profile screen, away from the buttons people tap often.

Theme classes live in `frontend/app/globals.css` (`card`, `card-dark`, `btn-primary | btn-dark | btn-ghost | btn-danger`, `field`, `pill-*`, `section-label`).

---

## 📷 Screenshots

<p align="center">
  <img src="docs/screenshots/redesign-phone.png" alt="Android app: Home, then the fare check flow Route, Estimate, Meter and Result" />
  <br /><sub><b>Android app:</b> Home, then the guided fare check (Route → Estimate → Meter → Result)</sub>
</p>

<p align="center">
  <img src="docs/screenshots/admin-dashboard.jpg" width="600" alt="Admin dashboard" />
  <br /><sub><b>Admin dashboard</b> (web; screenshot from before the redesign)</sub>
</p>

---

## 🏛️ Architecture

```mermaid
flowchart LR
    subgraph Client["Web browser or Android app (Capacitor) — Next.js 16 · React 19"]
        UI["Pages<br/>Zustand · React Query · i18next"]
        Scan["Scan pipeline<br/>ROI crop → on-device reader → Tesseract.js"]
        Map["Fare check<br/>Leaflet · place search · fare engine (lib/fare.ts)"]
        Admin["Admin portal (web)<br/>Recharts · live alerts"]
    end

    subgraph Backend["Express API · port 5001"]
        REST["REST /api/*<br/>JWT cookie (web) or Bearer token (app)"]
        GeoAPI["/api/geo/search · nearby · reverse · route"]
        AStar["A* shortest route<br/>Mumbai road graph in memory"]
        IO["Socket.IO<br/>admins room"]
    end

    DB[("MongoDB<br/>Mongoose")]
    OCR["OCR.space<br/>Engine 2"]
    Photon["Photon geocoder"]
    OSRM["OSRM (fallback routing)"]
    Tiles["OpenStreetMap tiles"]

    UI -->|"axios"| REST
    Scan -->|"cloud stage<br/>POST /api/ocr/scan"| REST
    REST -->|"OCR_SPACE_API_KEY"| OCR
    REST --> DB
    REST -->|"new_complaint · new_sos<br/>complaint_updated · sos_updated"| IO
    IO -->|"admin-only room"| Admin
    Map --> GeoAPI
    GeoAPI --> Photon
    GeoAPI --> AStar
    GeoAPI -->|"outside the map"| OSRM
    Map --> Tiles
```

**Scan flow in brief:** the browser crops the meter display, tries the on-device reader, then the cloud OCR stage (through the backend), then the offline Tesseract.js stage; the passenger confirms or edits the value before it is compared with the estimate. Fare estimates and verdicts are computed in the browser (`frontend/lib/fare.ts`); complaints, SOS alerts, and history are stored through the REST API.

---

## 🏗️ Tech Stack

### Frontend
| Technology | Version | Purpose |
|---|---|---|
| **Next.js** | 16.2.4 | React framework (App Router) |
| **React** | 19.2.4 | UI library |
| **TypeScript** | 5 | Type safety |
| **TailwindCSS** | 4 | Utility-first styling |
| **Zustand** | 5 | Global state (auth with localStorage persistence, fare, UI/toasts) |
| **Axios** | 1.15 | HTTP client with an offline mock-data interceptor |
| **Framer Motion** | 12 | Page & element animations |
| **Leaflet + React-Leaflet** | 1.9 / 5 | Interactive maps (OpenStreetMap tiles) |
| **Recharts** | 3 | Admin analytics charts |
| **Tesseract.js** | 7 | In-browser OCR fallback for meter images |
| **Socket.io-client** | 4.8 | Real-time admin notifications |
| **i18next + react-i18next** | 26 / 17 | Internationalisation (EN/HI/MR) with browser language detection |
| **@tanstack/react-query** | 5 | Server state, data fetching, and polling |
| **date-fns** | 4 | Date formatting |
| **lucide-react** | 1.x | Icons |
| **Capacitor** | 9 | Android app shell (camera, geolocation, secure storage, status bar, splash) |

### Backend
| Technology | Version | Purpose |
|---|---|---|
| **Node.js** | ≥18 | Runtime |
| **Express.js** | 4.x | REST API framework |
| **MongoDB + Mongoose** | Mongoose 8 | Database & ODM |
| **Socket.io** | 4.8 | Real-time admin events |
| **JWT (jsonwebtoken)** | 9 | Stateless authentication tokens |
| **bcryptjs** | 2.4 | Password hashing |
| **Multer** | 1.4 (lts) | Image upload handling (memory storage) |
| **Axios** | 1.15 | Nominatim proxy requests |
| **Helmet** | 7 | HTTP security headers |
| **cors** | 2.8 | Cross-origin resource sharing |
| **express-rate-limit** | 7 | Rate limiting |
| **Morgan** | 1.10 | HTTP request logging |
| **dotenv** | 16 | Environment variable management |
| **cookie-parser** | 1.4 | HttpOnly cookie parsing |
| **Nodemon** | 3 | Dev server auto-restart |

### External Services
| Service | Used for |
|---|---|
| **OCR.space (Engine 2)** | Cloud OCR stage, called by the backend with `OCR_SPACE_API_KEY` |
| **Photon (komoot)** | Place search, nearby places and reverse geocoding (called by the backend, `/api/geo/*`) |
| **OpenStreetMap / Overpass** | One-time download of Mumbai roads for the A\* route search (`backend/scripts/build-road-graph.js`) |
| **OSRM public server** | Fallback route distance when a trip is outside the Mumbai road map |
| **OpenStreetMap tiles** | Map tiles in Leaflet |

> **Declared but currently unused dependencies:** `package.json` still lists packages that the code does not import. Frontend: `@supabase/ssr`, `@supabase/supabase-js`, `next-intl`, `jose`, `react-hook-form`, `zod`, `@hookform/resolvers`, the `@radix-ui/*` packages, `class-variance-authority`, `clsx`, `tailwind-merge`, `tailwindcss-animate`. Backend: `@google-cloud/vision`, `tesseract.js` (the app uses the frontend copy), and `sharp` (used only by the scripts in `backend/scripts/ocr-eval`). Supabase is no longer used anywhere in the app.

---

## 📁 Project Structure

```
Autofair_TISD/
├── 📂 backend/                        # Express.js REST API + Socket.io
│   ├── 📂 config/
│   │   └── db.js                      # MongoDB connection setup
│   ├── 📂 controllers/
│   │   ├── authController.js          # Register, login, logout, getMe
│   │   ├── complaintController.js     # Create/list complaints, admin status updates, analytics
│   │   ├── fareController.js          # Fare estimate/verify, history, meter scan save, Nominatim proxy
│   │   ├── ocrController.js           # Cloud OCR proxy (OCR.space Engine 2)
│   │   ├── sosController.js           # SOS create, list, status update
│   │   └── userController.js          # Profile, ride history, deactivate, admin user list
│   ├── 📂 middleware/
│   │   ├── auth.js                    # JWT protect + role-based restrictTo()
│   │   └── upload.js                  # Multer config + base64 conversion for image uploads
│   ├── 📂 models/
│   │   ├── User.js                    # User schema (auth, contacts, locations)
│   │   ├── Complaint.js               # Complaint schema (type, plate, evidence, verdict)
│   │   ├── FareEstimate.js            # Stored fare calculations
│   │   ├── MeterScan.js               # Meter scan records
│   │   ├── RideHistory.js             # Ride records linking estimates, scans, complaints, SOS
│   │   ├── SosAlert.js                # SOS event records
│   │   └── Logs.js                    # StatusLog, AuditLog, WhatsappShareLog models
│   ├── 📂 routes/
│   │   ├── auth.js                    # /api/auth/*
│   │   ├── users.js                   # /api/users/*
│   │   ├── complaints.js              # /api/complaints/*
│   │   ├── fare.js                    # /api/fare/*
│   │   ├── sos.js                     # /api/sos/*
│   │   ├── ocr.js                     # /api/ocr/*
│   │   └── admin.js                   # /api/admin/* (admin-guarded)
│   ├── 📂 scripts/
│   │   ├── seed.js                    # Seed admin user to DB
│   │   └── ocr-eval/                  # Development scripts for exercising the OCR pipeline
│   ├── 📂 utils/
│   │   └── jwt.js                     # Token signing/verification + cookie options
│   ├── server.js                      # App entry: Express + Socket.io setup
│   ├── tests/                         # API tests (node --test)
│   ├── .env.example                   # Environment variable template
│   └── package.json
│
├── 📂 docs/
│   └── 📂 screenshots/                # Images used in this README
│
└── 📂 frontend/                       # Next.js 16 App Router application
    ├── 📂 app/
    │   ├── 📂 (admin)/admin/          # Admin-only route group
    │   │   ├── page.tsx               # Admin dashboard
    │   │   ├── layout.tsx             # Admin sidebar layout + live socket alerts
    │   │   ├── 📂 analytics/          # Charts & statistics page
    │   │   ├── 📂 complaints/         # Complaint management table
    │   │   ├── 📂 sos/                # SOS alert management
    │   │   ├── 📂 map/                # Hotspot map (incident grid)
    │   │   ├── 📂 users/              # User management
    │   │   └── 📂 archive/            # Cleared cases
    │   ├── 📂 (auth)/                 # Auth route group
    │   │   ├── 📂 login/              # User & admin login pages
    │   │   └── 📂 register/           # New user registration
    │   ├── 📂 (user)/                 # Authenticated user route group
    │   │   ├── layout.tsx             # User layout with Navbar
    │   │   ├── 📂 dashboard/          # User home dashboard
    │   │   ├── 📂 fare/               # Fare estimator page
    │   │   │   └── 📂 verify/         # Fare verification page
    │   │   ├── 📂 scan/               # Meter scan page (upload / photo / live)
    │   │   ├── 📂 complaints/         # My complaints + new complaint form
    │   │   ├── 📂 history/            # Ride history page
    │   │   └── 📂 profile/            # Profile settings page
    │   ├── SocketProvider.tsx         # Socket.io context provider (admin only)
    │   ├── providers.tsx              # Global providers wrapper
    │   ├── layout.tsx                 # Root layout (fonts, meta, providers)
    │   ├── page.tsx                   # Landing / splash page
    │   └── globals.css                # Global styles & CSS variables
    ├── 📂 components/
    │   ├── 📂 complaint/
    │   │   └── SOSButton.tsx          # Emergency SOS trigger button
    │   ├── 📂 map/
    │   │   ├── FareMap.tsx            # Leaflet map: pickup/drop-off, route, your position
    │   │   ├── PlaceInput.tsx         # Place box: current location, nearby, recent, search
    │   │   └── TripTracker.tsx        # Optional GPS trip tracker
    │   └── 📂 shared/
    │       ├── Navbar.tsx             # Top bar (back, language, SOS) + bottom bar
    │       ├── FlowSteps.tsx          # Route → Meter → Result step bar
    │       ├── LanguageSwitcher.tsx   # EN/HI/MR toggle
    │       ├── States.tsx             # Reusable loading/error/empty states
    │       └── Toast.tsx              # Global toast notification system
    ├── 📂 lib/
    │   ├── api.ts                     # Axios instance + all API calls + offline mock interceptor
    │   ├── fare.ts                    # Fare engine and verdict logic
    │   ├── sevenSegment.ts            # On-device seven-segment meter reader
    │   ├── geo.ts                     # Haversine distance + GPS trip accumulator
    │   ├── location.ts                # Instant location fix, recent places
    │   ├── native.ts                  # Android setup: secure token storage, back button, status bar
    │   ├── sosQueue.ts                # SOS alerts saved offline and sent later
    │   ├── imageUtils.ts              # Client-side image normalisation (to JPEG)
    │   ├── alertSound.ts              # Alert beep for admin notifications
    │   └── i18n.ts                    # i18next setup
    ├── 📂 locales/
    │   ├── en.json                    # English translations
    │   ├── hi.json                    # Hindi translations
    │   └── mr.json                    # Marathi translations
    ├── 📂 store/
    │   └── index.ts                   # Zustand stores: auth, fare, UI/toasts
    ├── 📂 public/                     # Static assets
    ├── proxy.ts                       # Next.js proxy (pass-through; no route blocking)
    ├── .env.example                   # Frontend env template
    ├── next.config.ts                 # Next.js config
    ├── postcss.config.mjs             # Tailwind CSS 4 build config
    ├── tsconfig.json                  # TypeScript config
    └── package.json
```

---

## 🚀 Getting Started

### Prerequisites

Make sure you have the following installed:

- **Node.js** ≥ 18.0.0 — [Download](https://nodejs.org)
- **MongoDB** (local) or a MongoDB Atlas URI — [Download](https://www.mongodb.com/try/download/community)
- **npm** ≥ 9
- A free **OCR.space API key** for the cloud OCR stage — [Get one](https://ocr.space/ocrapi) *(optional: without it the scanner still works with the on-device reader, offline fallback, and manual entry)*

---

### 1. Clone the Repository

```bash
git clone https://github.com/Jeetchavan02/Autofair_app.git
cd Autofair_app
```

---

### 2. Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Create environment file, then edit it (set JWT_SECRET and OCR_SPACE_API_KEY)
cp .env.example .env

# Seed the admin user into MongoDB
npm run seed

# Download the Mumbai road map for the A* route search (once per server, ~1 min, ~10 MB, not in git)
node scripts/build-road-graph.js
```

> Without the road map the app still works: routes fall back to OSRM, then to straight-line distance × 1.3. The caption under the map says which one was used.

**Start the backend dev server:**
```bash
npm run dev
# → AutoFair backend running at http://localhost:5001
# → Socket.io ready
# → MongoDB connected
```

---

### 3. Frontend Setup

```bash
cd ../frontend

# Install dependencies
npm install

# Create environment file
cp .env.example .env.local
# Contains: NEXT_PUBLIC_API_URL=http://localhost:5001/api
```

**Start the frontend dev server:**
```bash
npm run dev
# → Next.js running at http://localhost:3000
```

---

### 4. Open in Browser

| URL | Description |
|---|---|
| `http://localhost:3000` | Landing page |
| `http://localhost:3000/login/user` | User login |
| `http://localhost:3000/register` | User registration |
| `http://localhost:3000/dashboard` | User dashboard (authenticated) |
| `http://localhost:3000/login/admin` | Admin login |
| `http://localhost:3000/admin` | Admin dashboard (admin role only) |

> 📱 The camera, GPS, battery, and flash features need a browser that supports them and a secure context (`https://` or `localhost`).

---

### 5. Admin Account

Set `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` in `backend/.env`, then run `npm run seed` in `backend/`.
The script does nothing if that admin already exists. No password is stored in the code.

---

### 6. Run the Tests

```bash
cd backend
npm test   # API tests on an in-memory MongoDB, A* route search, and a check that the app and server fare engines agree
cd ../frontend
npm test   # fare engine, meter text parsing, location helpers
```

---

## 📱 Android App

The Android app is the same Next.js frontend exported as static files and wrapped with **Capacitor** (`frontend/android`, app ID `com.autofair.mumbai`).
It needs Node 24 for the Capacitor CLI, JDK 21 for Gradle, and the Android SDK command-line tools.

```bash
export PATH=/opt/homebrew/opt/node@24/bin:$PATH
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
```

**On the emulator** (it reaches the computer at `10.0.2.2`):

```bash
cd frontend
npm run android:sync                         # static build + copy into android/
cd android && ./gradlew assembleDebug        # → app/build/outputs/apk/debug/app-debug.apk
$ANDROID_HOME/platform-tools/adb install -r app/build/outputs/apk/debug/app-debug.apk
```

**On your own phone over Wi-Fi:** build with the computer's Wi-Fi address, then install the APK on the phone (allow "install unknown apps").
The backend and MongoDB must be running on the computer, and the phone must be on the same Wi-Fi.

```bash
cd frontend
NEXT_PUBLIC_API_URL=http://$(ipconfig getifaddr en0):5001/api npm run android:sync
cd android && ./gradlew assembleDebug
```

Debug builds allow plain `http` to the local backend; release builds are https-only and need the backend hosted online.

### Phone login (Firebase) — needed before the app will open

Passengers sign in with their phone number and an SMS OTP (Firebase phone auth, free tier).

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com), add an Android app with package `com.autofair.mumbai`.
2. Add the debug SHA-1 and SHA-256 (`cd frontend/android && ./gradlew signingReport`).
3. Download `google-services.json` into `frontend/android/app/` (it is git-ignored; the app crashes on start without it).
4. Authentication → Sign-in method → enable **Phone**. For testing without real SMS, add test numbers (e.g. `+91 9999999999` → `123456`).
5. Set `FIREBASE_PROJECT_ID` in `backend/.env`.

Without `FIREBASE_PROJECT_ID` (development only) the backend accepts the OTP `123456` for any number, which is what the browser version uses.

### Native features (`frontend/android/app/src/main/java/com/autofair/mumbai`)

| File | What it does |
|---|---|
| `AutoFairNativePlugin.java` | Bridge to the web app (`lib/autofairNative.ts`): SOS SMS, start/stop ride, ride detection switch, app-open actions |
| `RideService.java` | Foreground service during a ride: GPS every ~10 s (15 m minimum), uploads every 30 s, stops after 10 idle minutes; SOS by shaking 3× or pressing power 5× |
| `AutoDetect.java` | Activity recognition (motion sensors, no GPS): "In an auto?" when you get into a vehicle, "Ride over?" when you get out |
| `QuickWidget.java` | Home-screen widget: Check auto · Fare · SOS (SOS always opens the 5-second cancel countdown) |

---

## ⚙️ Environment Variables

### Backend — `backend/.env`

See [`backend/.env.example`](backend/.env.example) for the full list with comments.

| Variable | Notes |
|---|---|
| `PORT`, `HOST` | API port (default `5001`) and bind address (default `0.0.0.0`, so phones on the same network can reach it) |
| `MONGODB_URI` | Falls back to `mongodb://localhost:27017/autofair` if unset |
| `JWT_SECRET` | **Required in production**: the server refuses to start without it. Development uses a fixed dev-only value |
| `JWT_EXPIRES_IN` | Token lifetime (default `7d`) |
| `FRONTEND_URL`, `CORS_ORIGINS` | Allowed browser origins. The mobile app origins (`https://localhost`, `capacitor://localhost`) are always allowed |
| `OCR_SPACE_API_KEY` | Optional cloud OCR stage; if missing, `/api/ocr/scan` returns `503` and the app uses its on-device and offline stages |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | First admin account for `npm run seed` |
| `AUTH_RATE_LIMIT`, `GLOBAL_RATE_LIMIT`, `GEO_RATE_LIMIT` | Optional overrides for the rate limits |

### Frontend — `frontend/.env.local`

```env
# Backend API base URL
NEXT_PUBLIC_API_URL=http://localhost:5001/api
```

> 💡 The Socket.IO connection URL is derived from this value by removing the trailing `/api`.
>
> 💡 **Offline / Demo Mode**: If the backend is unreachable (network error or a 5xx response), the Axios interceptor in `lib/api.ts` serves mock data for the API calls it covers, so the UI can still be explored.
>
> Older `.env.local` files may contain `NEXT_PUBLIC_SUPABASE_*` values — they are no longer used.

---

## 📡 API Reference

All routes are prefixed with `/api`. Protected routes require a valid JWT, sent in the `autofair_token` HttpOnly cookie or as an `Authorization: Bearer <token>` header.

### 🔐 Auth — `/api/auth`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/auth/register` | Public | Register a new user |
| `POST` | `/auth/login` | Public | Login, sets the JWT cookie and returns the token |
| `POST` | `/auth/logout` | Protected | Clear JWT cookie |
| `GET` | `/auth/me` | Protected | Get current authenticated user |

### 👤 Users — `/api/users`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/users/profile` | Protected | Get user profile |
| `PATCH` | `/users/profile` | Protected | Update profile (name, phone, language, emergency contacts, saved locations) |
| `GET` | `/users/history` | Protected | Get ride history (paginated) |
| `DELETE` | `/users/account` | Protected | Deactivate own account (soft delete) |

### 💰 Fare — `/api/fare`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/fare/estimate` | Optional | Calculate a fare from route params (saved to history only when logged in) |
| `POST` | `/fare/verify` | Protected | Compare an expected fare with the meter fare and return a verdict |
| `GET` | `/fare/history` | Protected | Get past fare estimates |
| `POST` | `/fare/scan` | Protected | Save a meter scan record (multipart, field `image`) |
| `GET` | `/fare/search?q=` | Public | Proxy to Nominatim address search (Mumbai bias) |
| `GET` | `/fare/reverse?lat=&lon=` | Public | Proxy to Nominatim reverse geocoding |

> The app computes estimates and verdicts on the device (`frontend/lib/fare.ts`) and uses `/api/geo/*` below for places and routes. The endpoints above implement the same rules on the server.

### 🗺️ Geo — `/api/geo`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `GET` | `/geo/search?q=&lat=&lon=` | Public | Place search (Photon), ranked by distance from `lat`/`lon` (Mumbai centre if omitted) |
| `GET` | `/geo/nearby?lat=&lon=` | Public | Up to 6 named places around a position (no platforms, stops or footpaths) |
| `GET` | `/geo/reverse?lat=&lon=` | Public | Address for a position (falls back to "Current Location") |
| `GET` | `/geo/route?fromLat=&fromLon=&toLat=&toLon=` | Public | Road route `{ distanceKm, coordinates, source }`; `source` is `astar`, `osrm` or `straight_line` |

### 🔍 OCR — `/api/ocr`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/ocr/scan` | Protected | Send a base64 image (`{ "image": "data:image/jpeg;base64,..." }`) to OCR.space Engine 2 and return `{ success, text }` |

### 📝 Complaints — `/api/complaints`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/complaints` | Protected | Submit a complaint (multipart/form-data: optional `meterImage` ×1 and `images` ×3) |
| `GET` | `/complaints/my` | Protected | Get my complaints (paginated) |
| `GET` | `/complaints/:id` | Protected | Get a single complaint (owner or admin) |

### 🚨 SOS — `/api/sos`

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/sos` | Protected | Send SOS alert with GPS, battery level and reason |
| `GET` | `/sos/my` | Protected | Get my SOS history |

### 🔑 Admin — `/api/admin` *(Admin only)*

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/admin/analytics` | Overview stats + daily trend + type and verdict breakdown |
| `GET` | `/admin/complaints` | All complaints (filterable by status, type, priority, verdict) |
| `PATCH` | `/admin/complaints/:id/status` | Update complaint status + admin notes |
| `GET` | `/admin/sos` | All SOS alerts |
| `PATCH` | `/admin/sos/:id/status` | Update SOS status |
| `GET` | `/admin/users` | User list (role `user`, searchable) |
| `GET` | `/admin/map-data` | Incident markers (SOS + complaints with locations) |

### 🏥 Health Check

```bash
GET http://localhost:5001/health
# → { success: true, message: "AutoFair API is running", timestamp: "...", environment: "development" }
```

---

## 🗃️ Database Models

### `User`
```
_id, name, email, phone (10-digit Indian mobile), passwordHash, role (user|admin),
language (en|hi|mr), emergencyContacts[{name, phone}],
savedLocations[{label (home|work|other), name, address, lat, lng}],
profileImage, isActive, lastLogin, createdAt, updatedAt
```

### `Complaint`
```
_id, userId, type (fare|misconduct|sos),
categories[] (overcharging|rude_behavior|verbal_abuse|harassment|refusal_to_go|
              unsafe_driving|route_manipulation|physical_threat|bad_attitude|other),
description, images[], meterImage, ocrValue, ocrConfidence, isManuallyVerified,
expectedFare, actualFare, difference, differencePercent, verdict,
location{lat,lng,address}, route{pickup,dropoff,distance,duration}, autoPlate,
status (pending|in_progress|resolved|cleared), priority (low|normal|high|critical),
assignedAdmin, adminNotes, resolvedAt, whatsappShared, createdAt, updatedAt
```

### `FareEstimate`
```
_id, userId, pickup{address,lat,lng}, dropoff{address,lat,lng},
distance, duration, waitingMinutes, departureTime,
isNightSurcharge, hasToll, tollAmount, breakdown{},
totalFare, fareRangeMin, fareRangeMax, createdAt
```

### `SosAlert`
```
_id, userId, location{lat,lng,address,accuracy},
batteryPercent, reason (unsafe|harassment|overcharging|rash_driving|other), reasonText,
status (active|acknowledged|resolved),
priority (normal|high|critical — set from battery level: <15% critical, <30% high),
assignedAdmin, resolvedAt, whatsappShared, createdAt
```

### `MeterScan`
```
_id, userId, image, ocrValue, ocrRawText, confidence,
isManuallyVerified, manualValue, processingTime, frameCount, bestFrameIndex, createdAt
```

### `RideHistory`
```
_id, userId, estimateId, scanId, complaintId, sosId,
verdict, route{pickup,dropoff}, totalFare, meterReading, createdAt
```

### `Logs` (`StatusLog`, `AuditLog`, `WhatsappShareLog`)
```
StatusLog:        complaintId, targetType (complaint|sos), changedBy, fromStatus, toStatus, notes
AuditLog:         action, performedBy, targetId, targetType, details
WhatsappShareLog: userId, complaintId, sosId, type (complaint|sos|fare_report)
```

---

## 🖥️ Frontend Pages

### User Panel

| Route | Page | Description |
|---|---|---|
| `/` | Landing | Hero page with CTA |
| `/register` | Register | New account creation |
| `/login/user` | User Login | Email/password authentication |
| `/dashboard` | Home | Greeting and official tariff, *Check fare* and *Scan meter* cards, recent checks |
| `/fare` | Check fare · 1 Route | Pickup (auto-filled) and drop-off → A\* road route on the map (or GPS tracker) → fare estimate → *Next: check the meter* |
| `/fare/verify` | Check fare · 3 Result | Meter reading vs. estimate → verdict; file a complaint, what to say to the driver, WhatsApp sharing |
| `/scan` | Check fare · 2 Meter | Take a photo / live scan / upload / type the reading → confirm → result |
| `/complaints` | My Complaints | List of submitted complaints |
| `/complaints/new` | New Complaint | Complaint form with categories, plate number, and image evidence |
| `/history` | Ride History | Timeline of complaint-linked rides |
| `/profile` | Profile | Edit personal info, language, and emergency contacts |

### Admin Panel

| Route | Page | Description |
|---|---|---|
| `/login/admin` | Admin Login | Separate admin authentication |
| `/admin` | Dashboard | Key metrics, trend and category charts, pending cases, active SOS alerts |
| `/admin/analytics` | Analytics | Charts for daily trends and complaint breakdowns |
| `/admin/complaints` | Complaints | Filterable table + status/notes management |
| `/admin/sos` | SOS Alerts | SOS cards with user & location details and status updates |
| `/admin/map` | Hotspot Map | Incident grid with color-coded markers for SOS alerts and complaints |
| `/admin/users` | Users | User directory with role display |
| `/admin/archive` | Cleared Cases | Complaints marked as cleared |

---

## 🔐 Authentication & Roles

- **JWT** tokens are issued on login/registration and stored in an **HttpOnly cookie** (`autofair_token`, 7 days). The token is also returned in the response body, and the backend accepts it as a `Bearer` header.
- The backend `protect` middleware verifies the token on every protected route and rejects deactivated accounts.
- The `restrictTo('admin')` middleware blocks non-admin access to all `/api/admin/*` routes.
- On the frontend, **Zustand** (`useAuthStore`, persisted in `localStorage` as `autofair-auth`) keeps the user object for instant hydration; the user and admin layouts redirect based on the stored role. `proxy.ts` does not block routes — access control for data is enforced by the API.
- A `401` response makes the Axios interceptor dispatch an `auth:unauthorized` browser event.

### Role Routing
```
user  → /dashboard, /fare, /scan, /complaints, /history, /profile
admin → /admin, /admin/analytics, /admin/complaints, /admin/sos,
        /admin/map, /admin/users, /admin/archive
```

---

## 🌐 Internationalisation

The app supports **3 languages** via `i18next` + `react-i18next`:

| Code | Language | File |
|---|---|---|
| `en` | English (default) | `locales/en.json` |
| `hi` | हिंदी (Hindi) | `locales/hi.json` |
| `mr` | मराठी (Marathi) | `locales/mr.json` |

- The initial language is detected from `localStorage`, then the browser language, with English as the fallback.
- The `LanguageSwitcher` component switches instantly without a page reload, saves the choice to `localStorage`, updates the `html` `lang` attribute, and sends it to the user's profile (`PATCH /api/users/profile`).

---

## 🧪 Testing

### Backend API tests

```bash
cd backend
npm test
```

Runs on Node's built-in test runner with an in-memory MongoDB: auth (cookie and Bearer), fare rules and
verdict boundaries, complaints (server-side verdict and priority), SOS (validation, retry de-duplication),
map endpoints (search, nearby, reverse, route with its fallbacks), the A\* route search (checked against plain
Dijkstra on random road maps, one-way streets), the production `JWT_SECRET` check, and a parity check that
`frontend/lib/fare.ts` and `backend/utils/fare.js` give identical results.

### Frontend unit tests

```bash
cd frontend
npm test
```

Fare engine, meter text parsing, and the location helpers (distance labels, recent places, saved position).

### Frontend Lint Check

```bash
cd frontend
npm run lint
```

### Production Build Validation

```bash
cd frontend
npm run build
# Type-checks and compiles all routes
```

---

## 🔌 Real-Time (Socket.io)

AutoFair uses Socket.io for live admin notifications.

**Events emitted by the backend to the `admins` room:**
| Event | Trigger | Payload |
|---|---|---|
| `new_complaint` | User submits a complaint | Complaint summary (id, type, verdict, priority, status, createdAt, userId) |
| `new_sos` | User sends SOS | SOS summary (id, location, battery, priority, reason, user name and phone) |
| `complaint_updated` | Admin changes a complaint status | `{ _id, status }` |
| `sos_updated` | Admin changes an SOS status | `{ _id, status }` |

**Client (admin) connections:**
- The `SocketProvider` connects only when the logged-in user has `role: 'admin'`, using `NEXT_PUBLIC_API_URL` without the trailing `/api` (default `http://localhost:5001`).
- On connect it emits `join_admin_room`. The server verifies the JWT (from the cookie or a token argument) and only joins admins to the `admins` room, replying `admin_joined` or `admin_denied`. The legacy event name `join_admin` is also accepted.
- The admin layout listens for the events: a new SOS shows a toast and plays an alert beep, a new complaint shows a toast, and all admin data queries are refreshed. Admin pages also poll periodically (every 10–30 seconds) as a backup.

---

## 📸 OCR Meter Scanning

The scan page (`/scan`) offers three input modes: **upload an image**, **take a photo**, and **live video scan**. A dashed guide box on the camera view shows where to place the meter display.

### Pipeline

1. **Preparation (in the browser)** — Uploaded images are normalised first: formats such as WebP or AVIF are converted to JPEG, oversized photos are downscaled, and images the browser cannot decode produce a clear message. The centre of the frame (72% of the width × 45% of the height, matching the guide box) is cropped, upscaled 2×, and encoded as JPEG.
2. **Stage 1 — on-device seven-segment reader** (`lib/sevenSegment.ts`) — Locates the digit row, corrects small tilt or slant, checks which of the seven bars are lit for each digit, and applies sanity checks. It runs entirely in the browser (no network) and declines to answer when it is not sure.
3. **Stage 2 — OCR.space Engine 2 (cloud)** — If the on-device reader returns nothing, the cropped image is sent to `POST /api/ocr/scan`; the backend calls OCR.space using `OCR_SPACE_API_KEY`.
4. **Stage 3 — Tesseract.js (offline)** — If the cloud call fails (for example no connection, quota reached, or no key configured), Tesseract.js runs in the browser with a digits-only configuration. Its readings are always shown as needing confirmation.
5. **Manual entry** — The passenger can always type the fare. Readings below the confidence threshold, and cases where no value is found, prompt the passenger to confirm or enter the value manually.

### Reading the fare from OCR text

A number is accepted as the fare only if it looks like a meter fare: no leading zero (that is usually the wait-time row), decimals of `.00` or `.50`, and a value between ₹21 and ₹5000. A missing decimal point is restored (for example `13800` → `138.00`). Short bare numbers such as distance or wait time are ignored.

### Live scanning

In live mode the on-device reader runs on a camera frame about every 0.5 seconds, and a value is accepted only when **three consecutive readings agree within ₹2**. The camera screens show a flash (torch) toggle when the device and browser support it. The "Scan Meter" button can still be used to capture a single frame.

### After a reading

The detected value is shown for the passenger to confirm or correct, with optional waiting time. Continuing opens `/fare/verify`, which compares the reading with the estimated fare.

**Supported input:** camera capture and image files in any format the browser can decode (JPEG, PNG, WebP, AVIF, and so on). Complaint evidence uploads accept JPEG, PNG, WebP, and GIF up to 5 MB each.

---

## 🗺️ Maps & Geocoding

- **Leaflet** + **React-Leaflet** render interactive maps with OpenStreetMap tiles (no API key needed).
- **Your location:** the phone's last known position appears at once, then GPS refines it to ~25 m (`frontend/lib/location.ts`). The pickup follows you until you choose or type another one.
- **Place search, nearby places and reverse geocoding** go through the backend (`/api/geo/*`), which calls the **Photon** geocoder (OpenStreetMap data). Results are ranked by distance from you.
- **Route distance: A\* shortest path.** `backend/scripts/build-road-graph.js` downloads Mumbai's drivable roads once from OpenStreetMap (≈172,000 junctions). `backend/utils/roadGraph.js` loads them into memory and runs A\* with a straight-line (haversine) heuristic: one-way streets are respected, motorways, sea links and private roads are left out, and a pin up to 1 km from a road is joined to the nearest one. A search takes a few milliseconds. Trips outside the map use **OSRM**, then straight-line distance × 1.3.
- The fare is based on the **shortest** road distance, which can be shorter than the route a driver actually takes (for example a faster main road).
- **Optional GPS trip tracker** — "Track trip with GPS" accumulates the distance with the Haversine formula, ignoring fixes with a reported error above 50 m, movements under 5 m, and jumps above 120 km/h. "Use GPS distance" then replaces the map-route distance in the estimate.
- Map data © OpenStreetMap contributors (ODbL).
- The admin **Hotspot Map** (`/admin/map`) plots incident markers on a grid positioned around central Mumbai using the data from `/api/admin/map-data` (it does not use map tiles):
  - 🔴 **Red** — SOS alerts
  - 🟠 **Orange** — Fare dispute complaints
  - ⚪ **White** — Other reports (misconduct)

---

## 🛡️ Security

| Measure | Implementation |
|---|---|
| **Password Hashing** | bcryptjs with salt rounds of 12 |
| **JWT Cookies** | HttpOnly; `Secure` and `SameSite=Strict` in production, `SameSite=Lax` in development |
| **HTTP Headers** | Helmet.js default headers (the Content-Security-Policy header is disabled in this configuration) |
| **Rate Limiting** | 200 requests per 15 minutes per IP (global); 1000 per 15 minutes on register/login (set high for development — lower it for production) |
| **Input Validation** | Mongoose schema validators and server-side checks |
| **Role Guard** | `restrictTo('admin')` middleware on all admin routes |
| **Socket.IO** | Only a valid admin JWT can join the `admins` room |
| **CORS** | Origin allow-list (`FRONTEND_URL` plus `http://localhost:3000`) with credentials |
| **Image Upload** | Multer filter (JPEG, PNG, WebP, GIF only), 5 MB per file, up to 5 files per request; images are stored in MongoDB as base64 data URLs |
| **Secrets** | `.env` files are git-ignored; use the provided `.env.example` templates |

---

## 🗺️ Fare Calculation Logic

Based on the **Mumbai auto-rickshaw tariff** configured in `frontend/lib/fare.ts` (mirrored in `backend/controllers/fareController.js`):

```
Base Fare:         ₹26 for first 1.5 km
Per km Rate:       ₹17.14 / km (after 1.5 km)
Waiting Charge:    ₹1 per completed 80 seconds
Night Surcharge:   +25% (departure between 12:00 AM and 5:00 AM)
Toll:              Actual toll amount (if applicable)
Total:             Rounded up to the next rupee
```

The night surcharge applies to the base fare plus distance and waiting charges; tolls are added afterwards. The estimate also shows a ±10% range.

> ⚠️ The rates live in code, not in a database. Check them against the current official tariff before relying on the results.

**Verdicts:**
| Difference | Verdict |
|---|---|
| ≤ 10% over estimate | ✅ `fair` |
| 10–20% over | 🟡 `slightly_high` |
| 20–40% over | 🟠 `suspicious` |
| > 40% over | 🔴 `likely_overcharged` |

Verdicts are decision-support labels based on the configured estimate, not a legal finding. A meter reading below the estimate is shown as `fair`.

---

## 🤝 Contributing

1. **Fork** the repository
2. Create a feature branch: `git checkout -b feature/my-feature`
3. Commit your changes: `git commit -m 'feat: add my feature'`
4. Push to branch: `git push origin feature/my-feature`
5. Open a **Pull Request**

### Code Style
- **TypeScript** for all frontend files
- **ESLint** configured (`eslint.config.mjs`) — run `npm run lint` before committing
- Follow existing file and folder naming conventions

---

## 📄 License

The backend `package.json` declares the **MIT** license. No `LICENSE` file is included in the repository yet.

---

<div align="center">

**Built with ❤️ for Mumbai commuters**

*AutoFair — Because every rupee counts.*

</div>
