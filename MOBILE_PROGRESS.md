# Mobile app progress

Companion tracker for the competition work: [competition/PROGRESS.md](competition/PROGRESS.md).
Project guide and decisions: [CLAUDE.md](CLAUDE.md).

Status key: `[ ]` todo · `[~]` in progress · `[x]` done and verified · `[!]` blocked (reason given)

## Commit plan (10 commits, one per phase; "commit N" is used everywhere as the phase name)

| Commit | Phase | Covers | Status |
|---|---|---|---|
| 1 | Import and plan | Project files, CLAUDE.md, trackers, rules checklist, open questions | [x] |
| 2 | Backend hardening | Known bugs, geo + route endpoints, error format, CORS, validation, env, tests | [x] |
| 3 | Shared fare logic and frontend fixes | One fare engine + tests, auth restore, route guards, waiting time, complaint verdict/route, demo-mode gate | [x] |
| 4 | Mobile-ready, responsive frontend | Static export target, no Next route handlers, responsive pass (same look), touch targets, safe areas | [x] |
| 5 | Capacitor shell | Android project (iOS later), secure token storage, Bearer auth, back button, splash | [x] |
| 6 | Native features | Camera + live scan, GPS + trip tracker, battery, offline SOS queue (done); bundled Tesseract, haptics, background GPS (open) | [x] |
| 7 | Avishkar Demo Mode and humanities features | Labelled offline demo, polite-script player with TTS, pictorial tariff card, driver view, "why this fare", accessibility, masked civic view | [ ] |
| 8 | Research package | Verified literature, tariff verification, proposal, instruments EN/HI/MR, analysis pipelines, anonymity check | [ ] |
| 9 | Poster, model and podium | 1 m × 1 m poster PDF, model print files + bill of materials, deck + notes, speaking and Q&A | [ ] |
| 10 | Release and audit | Signed APK/AAB config, deployment guide, privacy policy, account deletion, README, DEMO_QA, SCORE_AUDIT, OPEN_ITEMS | [ ] |

## Commit 1: import and plan

- [x] Copied the team repo's files at `f501e2a` into this repo (fresh history).
- [x] Toolchain check (see CLAUDE.md). No Android SDK, no Xcode, no CocoaPods.
- [x] Wrote CLAUDE.md, this file, competition/PROGRESS.md, competition/RULES_CHECKLIST.md.

## Scope change (6 Dec 2026)

The user asked to focus on a working **Android** app first and pause the competition material
(commits 7–9 in the table above move to later). iOS stays configured but untested (no Xcode).

## Known bugs (fixed in commits 2–3)

- [x] Session restore: `/auth/me` runs at startup with the cookie (web) or the stored token (mobile); 401 clears the session, offline keeps it.
- [x] Complaints: the server computes verdict, difference and priority; the form sends route and waiting time.
- [x] Scan page waiting time recomputes the expected fare (`expectedFareFor` in `lib/fare.ts`).
- [x] Client-side guard on passenger pages (guests may use fare, scan and verify).
- [x] Mock data only with `NEXT_PUBLIC_DEMO_MODE=true` (`lib/demoData.ts`).
- [x] No hard-coded JWT secret in production; seed admin from env.
- [x] Env-based rate limits, zod validation, unused packages removed.
- [x] Fare engine parity test (backend runs `frontend/lib/fare.ts` against `backend/utils/fare.js`).
- [x] `PORT` default is 5001.

## Commit 4: what changed

- `npm run build:mobile` (`BUILD_TARGET=mobile`) makes a static export in `frontend/out`; it refuses to build without `NEXT_PUBLIC_API_URL`.
- Geo route handlers and `proxy.ts` removed; the map calls `/api/geo/*` on Express. Auth guarding is done client-side by `RequireAuth`.
- Phone layout (checked at 375 px, no sideways scroll on dashboard, fare, scan, complaints, profile, register):
  safe-area padding, a 5-tab bottom bar with short labels, compact language switcher in the header,
  hover effects only on devices that hover, 16 px inputs (no iOS zoom), 44 px touch targets,
  one-column forms on narrow screens, map no longer steals one-finger scroll.
- Language switch now saves to the profile through the API (the old call used a wrong URL).
- On the mobile build the home page hides the Admin entry and sends signed-in passengers to the dashboard.

## Commit 5: what changed (verified on the AutoFair_Pixel emulator, Android 16)

- Capacitor 9 Android project in `frontend/android`, app ID `com.autofair.mumbai`.
- `lib/native.ts`: login token in Keystore-backed secure storage, Android back button, status bar style.
- Debug-only network security config allows http to `10.0.2.2`; `CAP_DEV=true` allows the http API from the https WebView.
- Checked on the emulator: app opens, passenger login works, login survives force-stop + relaunch,
  place search, road route (Bandra → Andheri 7.98 km) and fare estimate (₹138) work against the local backend.
- Bug found on the phone and fixed: departure time was filled in UTC (5.5 h behind in India), and both
  fare engines judged night time in the machine's zone. Both now use IST; tests run in IST, UTC and New York time.
- Not done yet: app icon and splash art (Capacitor defaults), iOS project, camera/GPS permissions (commit 6).

## Commit 6: what changed (each checked on the AutoFair_Pixel emulator)

- Android permissions: camera, location, network state. Android's own prompts appear on first use.
- SOS online: alert stored with phone GPS, battery, reason and clientId (201); WhatsApp link handed to the system.
- SOS offline: alert saved on the phone, emergency contact gets a prefilled SMS (works without data),
  and the alert is sent automatically within seconds of reconnecting. Also retried on app resume,
  every 30 s while queued, and after the next login if the passenger was signed out.
- Fixed while testing: without ACCESS_NETWORK_STATE the WebView always reported "online";
  a retry before the saved token loaded caused a 401 that signed the passenger out;
  the SOS dialog did not cover the tab bar; the camera box did not match the area actually read
  (phone streams are portrait, the view was cropped to 16:9) and the buttons covered it.
- Meter photo: on-device reader, then OCR.space (needs OCR_SPACE_API_KEY, not set locally), then
  offline reader, then manual entry, all run on the device. Real meters still need a real phone.
- Complaint with three photos from the Android photo picker, plate, GPS and description: stored (201).
- Complaints page: header button read "Confirm" and the empty state read "No rides yet"; fixed (EN/HI/MR).

Still open after commit 6: haptics, background GPS for the trip tracker (icon, splash, offline reader and admin order done in commit 7).

## Commit 7: what changed (checked on the AutoFair_Pixel emulator)

- Admin lists put the most urgent first: `priorityRank` (low 0 … critical 3) is stored next to the
  priority word and used for sorting. Tests fail on the old text sort and pass now.
  Existing databases: run `node scripts/backfill-priority-rank.js` once (safe to repeat).
- Offline meter reader bundled in the app (`scripts/copy-ocr-assets.mjs`, run by `build:mobile`):
  worker, SIMD engine and the compact English model (stored unzipped, because the Android build
  unzips .gz assets). Checked in airplane mode with the model cache cleared: read "138.00" from a photo.
  APK grows from 5.6 MB to 10.8 MB. The website still loads the reader from the CDN.
- App icon and splash from the AF logo on the app's cream background (`scripts/make-app-art.mjs`,
  then `npx capacitor-assets generate --android`). The "AF" is set in Helvetica Bold, not Syne
  (Syne is not installed here).

## Git commit "Phase 7": location, place search and shortest route (checked on the AutoFair_Pixel emulator)

- Pickup fills itself: the phone's last known position comes back in under a second (710 ms cold on the
  emulator), then GPS sharpens it to ~25 m. The last position is kept for 30 min so the map opens on it.
  Pickup keeps following the phone until the passenger picks or types a pickup.
- Pickup and drop boxes work like ride-hailing apps: on tap, "Use current location", nearby places
  with distances (`GET /api/geo/nearby`, platforms/stops/footpaths filtered out) and the last 5 picked
  places; while typing, results nearest the passenger first (`/api/geo/search?lat=&lon=`); arrow keys,
  Enter / the keyboard's Search key pick (Enter before results arrive takes the best match), swap button.
- Route: A* (haversine heuristic) on a Mumbai road graph built once from OpenStreetMap
  (`cd backend && node scripts/build-road-graph.js`: 171,790 junctions, 319,595 one-way road pieces,
  ~1 min, 9.9 MB, gitignored, must be run on every server). Respects one-way streets, leaves out
  motorways and private roads. Loads in ~0.3 s, each route takes 1–13 ms. Outside the map: OSRM, then
  straight line ×1.3. The map caption says which one was used. Map data © OpenStreetMap contributors (ODbL).
- Checked: Bandra → Andheri 7.84 km (OSRM fastest route 7.97 km), Powai → Ghatkopar 4.81 vs 5.59,
  Kurla → BKC 1.97 vs 2.34, Borivali → Goregaon 9.11 vs 10.60. Tests compare A* with plain Dijkstra
  on 40 random road maps.
- On the emulator: pickup auto-filled, nearby list, recent list, "andheri station" + Enter drew an
  8.40 km A* route, swap, locate button ("Current location" in 0.1 s, street name after the lookup),
  permission denied (message: allow it in settings or type the pickup). Not checked: a real phone's GPS.

## Redesign (7 Dec 2026): soft minimal look and one navigation flow

- Theme in `frontend/app/globals.css`: `card`, `card-dark`, `btn-primary|dark|ghost|danger|success`, `field`, `pill-*`,
  `count`, `section-label`; colours `ink`, `line`, `primary` (yellow). Old neo classes were converted by script.
- Navigation (`components/shared/Navbar.tsx`): bottom bar Home · History · raised **Check fare** · Complaints · Profile;
  top bar has back (inner screens), language and a red SOS button in the same place on every screen.
- Fare check is one flow with a step bar (`components/shared/FlowSteps.tsx`): Route → Meter → Result.
  Meter step: "Take a photo" first, then live scan, upload, or type the reading.
- Result screen: the "NO TO PAY" button is removed. "What to say to the driver" keeps the polite script
  (no "refuse to pay" wording). Verdict now uses the fare engine's four levels (it showed "Likely overcharged" for 10–20% before).
- A* snapping widened from 300 m to 1 km so pins inside lakes/parks (e.g. Powai Lake) still get a road route.
- Checked in the browser at phone size: Home, fare flow end to end, History, Complaints, New complaint, Profile,
  login, welcome; desktop Home. Admin pages were converted by the script only and not reviewed by eye.

## Tests

- Backend: `cd backend && npm test` (47 tests).
- Frontend: `cd frontend && npm test` (meter text parsing, fare helpers, location helpers), `npm run lint`, `npm run build`.

## Risks

| Risk | Impact | Plan |
|---|---|---|
| No Android SDK on this machine | Cannot build or run an APK here | Ask to install Android Studio (large download) before commit 5; JDK 21 also needed (AGP does not support JDK 25/26) |
| No Xcode | Cannot build iOS here | Generate and configure the iOS project; list exact manual steps |
| Static export blockers | Route handlers, `proxy.ts`, dynamic routes, server-only code | Move geo to Express; client-only pages; audit every route in commit 4 |
| Camera / WASM inside WebView | Live scan or Tesseract may fail on some devices | Bundle Tesseract assets locally; native camera fallback; test on a device |
| Background GPS | Trip tracker stops when the screen is off | Background-location plugin with Android foreground service; foreground-only fallback |
| CORS from Capacitor origins | API calls fail in the app | Allow `https://localhost`, `capacitor://localhost`, `http://localhost`; verify with a real request |
| Cloud deployment needs sign-ups | Phone cannot reach a local backend in release | Ask before creating Atlas / Render accounts; LAN or tunnel for dev |

## Gotchas

- `frontend/AGENTS.md`: Next.js 16 differs from older docs; read `node_modules/next/dist/docs/` before changing config.
- `.gitignore` ignores `**/build/`; the Android project's `build/` folders stay ignored, as intended.

## Next step

Release build setup: signing config (keystore.properties, never committed), https API URL, release APK/AAB, README mobile section.

## Features round (Dec 2026, branch `features`)

- [x] Passenger app is mobile-only; landing screen and driver-script button removed
- [x] Phone number + OTP login (Firebase); email login kept for admins only
- [x] Plate check: scan/type a plate → rating, reviews, complaints, good/avoid badge; ratings after the ride
- [x] One-tap "driver refused to go"
- [x] SOS texts every emergency contact with a live ride link (`/t/<token>` page on the backend)
- [x] Background ride tracking, "In an auto?" / "Ride over?" detection, shake / power-button SOS with a 5 s cancel countdown
- [x] Overcharge heatmap (passengers) and repeat offenders with CSV export (admin)
- [x] Home-screen widget, voice input (EN/HI/MR) with on-device English translation, offline Mumbai map
- [ ] Not yet run on a device: needs `google-services.json`, then `npm run android:sync` and a Gradle build
