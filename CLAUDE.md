# AutoFair app: project guide

AutoFair helps Mumbai auto-rickshaw passengers check fares against the official tariff, read the meter,
assert their rights politely in English / Hindi / Marathi, file complaints and send SOS alerts. RTO admins
handle complaints and SOS on a web panel. This repo turns the existing web app into:

1. an installable mobile app (Android + iOS) built with **Capacitor** around the existing Next.js frontend, and
2. a research entry for **Avishkar 2026-27**, Category 1 (Humanities, Languages and Fine Arts), Level 1 (UG).

Source of truth after any restart: this file + `MOBILE_PROGRESS.md` + `competition/PROGRESS.md`.

## Layout

```
backend/        Express 4 + MongoDB (Mongoose 8) + Socket.IO, port 5001
  controllers/  auth, fare, complaint, sos, user, ocr
  routes/       /api/auth|users|complaints|fare|sos|ocr|admin
  scripts/      seed.js (admin user), ocr-eval/ (synthetic meter images + accuracy runner)
frontend/       Next.js 16 App Router, React 19, TS, Tailwind 4, Zustand, React Query, Leaflet, i18next
  app/(user)/   dashboard, fare, fare/verify, scan, complaints, complaints/new, history, profile
  app/(admin)/  admin panel (web only; in the mobile export but not linked)
  app/(auth)/   login/user, login/admin, register
  lib/          api.ts (Axios), fare.ts (fare engine), sevenSegment.ts (meter reader), geo.ts, imageUtils.ts
  locales/      en.json, hi.json, mr.json
competition/    Avishkar deliverables: rules checklist, research, poster, model, podium, speaking
docs/           screenshots
```

## Commands

```bash
# backend
cd backend && npm install && cp .env.example .env   # set JWT_SECRET, OCR_SPACE_API_KEY
npm run seed && npm run dev                          # http://localhost:5001, GET /health
node scripts/build-road-graph.js                     # once per server: Mumbai roads -> data/road-graph.json (~1 min, 10 MB, gitignored)
# frontend
cd frontend && npm install && cp .env.example .env.local
npm run dev                                          # http://localhost:3000
npm run build && npm run lint
```

# tests
cd backend && npm test                               # needs mongod; MONGOMS_SYSTEM_BINARY=/opt/homebrew/bin/mongod
cd frontend && npm test
# mobile static export (emulator reaches the host at 10.0.2.2)
cd frontend && NEXT_PUBLIC_API_URL=http://10.0.2.2:5001/api npm run build:mobile   # -> frontend/out
```

Android (debug build against the local backend):

```bash
export PATH=/opt/homebrew/opt/node@24/bin:$PATH
export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools
$ANDROID_HOME/emulator/emulator -avd AutoFair_Pixel &          # start the emulator
cd frontend && npm run android:sync                            # static build + copy into android/
cd android && ./gradlew assembleDebug                          # -> app/build/outputs/apk/debug/app-debug.apk
$ANDROID_HOME/platform-tools/adb install -r app/build/outputs/apk/debug/app-debug.apk
```

App icon and splash: edit `frontend/scripts/make-app-art.mjs`, then
`node scripts/make-app-art.mjs && npx capacitor-assets generate --android --iconBackgroundColor '#F4EBD0' --splashBackgroundColor '#F4EBD0'`
(the generator reformats AndroidManifest.xml; discard that change).

Release builds: sync with `CAP_DEV=false` and an https `NEXT_PUBLIC_API_URL` (commit 10).

## Fare rules (mirrored in backend/controllers/fareController.js and frontend/lib/fare.ts)

₹27 for the first 1.5 km, ₹18.22/km after (MMRTA revision effective 1 Sep 2026), ₹1 per 80 s waiting, +25% night (00:00–05:00) on
base+distance+waiting, tolls added after, total rounded up; range ±10%.
Verdict on (meter − estimate)/estimate: ≤10% fair, ≤20% slightly_high, ≤40% suspicious, >40% likely_overcharged.
These rates must be verified against the current official notification (commit 8) before any public claim.

## Meter scanning

Crop (centre 72% × 45%, 2× upscale) → on-device seven-segment reader → OCR.space via `POST /api/ocr/scan`
→ Tesseract.js → manual entry. Live mode reads every ~0.5 s and accepts after 3 readings within ₹2.
A fare token is accepted only if: no leading zero, decimals .00/.50, ₹21–₹5000; "13800" → 138.00.

## Decisions

| # | Decision | Why |
|---|---|---|
| D1 | New repo `Autofair_app`, fresh history, files copied from the team repo at commit `f501e2a` | Clean ~10-commit, phase-by-phase history |
| D2 | One branch, `main` (the prompt suggested `mobile-app` and `avishkar`) | Empty repo, one owner, 10 phase commits; branches add no safety here |
| D3 | Capacitor wraps a static export of the Next.js frontend (`BUILD_TARGET=mobile`) | Reuses all UI code; no Expo / React Native |
| D4 | Admin panel stays web-only: its pages are still in the static export but never linked in the app | Lower risk, admins use a laptop; Next cannot drop a route group from an export without moving files |
| D5 | Native auth uses a Bearer token in Keychain/Keystore-backed storage; web keeps the HttpOnly cookie | WebView cookies are unreliable across `capacitor://` / `https://localhost` |
| D6 | Geocoding and route distance move from Next route handlers to Express | Static export cannot run route handlers |
| D7 | Offline mock data only when `NEXT_PUBLIC_DEMO_MODE=true`; always off in normal and release builds | Mock data currently hides real failures |
| D8 | "Avishkar Demo Mode" is explicit and labelled, never silently on; SOS in demo mode is simulated | Judges must never be misled; no real contact is messaged |
| D9 | Soft minimal design (warm off-white, white and charcoal cards, one yellow accent, DM Sans, rounded corners) replaced the neo-brutalist look on 7 Dec 2026, at the user's request. One navigation: bottom bar Home · History · [Check fare] · Complaints · Profile; SOS fixed in the top bar; fare check is one guided flow Route → Meter → Result; sign-out only on Profile | Easier to learn and use one-handed (HMI: one primary action, consistent places, labels on every icon, emergency control always visible) |
| D10 | App ID `com.autofair.mumbai` | `in.autofair.*` is not a valid Java package (`in` is a keyword) |
| D11 | Debug builds allow http (debug network security config + `CAP_DEV`): 10.0.2.2 on the emulator, the Mac's Wi-Fi address on a real phone; release is https-only | Local testing on emulator and phone without weakening release builds |
| D12 | Night surcharge is judged in IST, not the device/server zone | A UTC server or a phone set to another zone would charge night fares wrongly |
| D13 | Route distance = A* shortest road distance on our own Mumbai road graph (OpenStreetMap, downloaded once); OSRM, then straight line ×1.3, only as fallbacks | User asked for a path-finding shortest distance; public Overpass is too busy to query per ride. Autos cannot use motorways/sea links, so those are left out. Shortest ≠ fastest: a driver on a longer main road can look "slightly high"; kept on purpose (user decision, 7 Dec 2026) |

## Rules for every change

- Never commit `.env`, keystores, passwords, or `competition/identity-blocklist.txt`.
- No AI attribution in commits or PRs.
- Competition deliverables carry **no** names, college, department, GitHub usernames or this repo URL.
  Run `scripts/anonymity_check` before every export (added in commit 8).
- Never fabricate data, survey results, quotes, accuracy numbers or citations. Missing data stays as
  `[[TO COLLECT]]`; layout-only numbers are labelled `ILLUSTRATIVE – NOT REAL DATA` and never exported.
- Never claim something works without running it. If it cannot be run here, say so and list the manual steps.
- The web app must keep building (`npm run build`, `npm run lint`) after every phase.
- Ask before paid services, sign-ups, installing large toolchains, or scope changes.

## Machine toolchain (checked 6 Dec 2026)

Node 22.23.4 (default), Node 24 (`/opt/homebrew/opt/node@24`, keg-only: the Capacitor 9 CLI needs it),
npm, MongoDB (`mongod`), Python 3.12 + python-pptx 1.0.2, JDK 21 (`openjdk@21`, for Gradle), JDK 25/26,
Android command-line tools at `/opt/homebrew/share/android-commandlinetools` (platform 37, build-tools 37,
emulator, system image android-36 google_apis arm64), emulator `AutoFair_Pixel` (Pixel 7), `gh` logged in.
**Missing:** Android Studio, Xcode (only Command Line Tools), CocoaPods, ClamAV, exiftool, qpdf, Ghostscript.
