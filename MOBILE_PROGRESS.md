# Mobile app progress

Companion tracker for the competition work: [competition/PROGRESS.md](competition/PROGRESS.md).
Project guide and decisions: [CLAUDE.md](CLAUDE.md).

Status key: `[ ]` todo · `[~]` in progress · `[x]` done and verified · `[!]` blocked (reason given)

## Commit plan (10 commits, one per phase; "commit N" is used everywhere as the phase name)

| Commit | Phase | Covers | Status |
|---|---|---|---|
| 1 | Import and plan | Project files, CLAUDE.md, trackers, rules checklist, open questions | [x] |
| 2 | Backend hardening | Known bugs, geo + route endpoints, error format, CORS, validation, env, tests | [ ] |
| 3 | Shared fare logic and frontend fixes | One fare engine + tests, auth restore, route guards, waiting time, complaint verdict/route, demo-mode gate | [ ] |
| 4 | Mobile-ready, responsive frontend | Static export target, no Next route handlers, responsive pass (same look), touch targets, safe areas | [ ] |
| 5 | Capacitor shell | Android + iOS projects, secure token storage, Bearer auth, back button, splash, icons | [ ] |
| 6 | Native features | Camera + live scan, GPS + trip tracker, battery, offline SOS queue, share, haptics, bundled Tesseract | [ ] |
| 7 | Avishkar Demo Mode and humanities features | Labelled offline demo, polite-script player with TTS, pictorial tariff card, driver view, "why this fare", accessibility, masked civic view | [ ] |
| 8 | Research package | Verified literature, tariff verification, proposal, instruments EN/HI/MR, analysis pipelines, anonymity check | [ ] |
| 9 | Poster, model and podium | 1 m × 1 m poster PDF, model print files + bill of materials, deck + notes, speaking and Q&A | [ ] |
| 10 | Release and audit | Signed APK/AAB config, deployment guide, privacy policy, account deletion, README, DEMO_QA, SCORE_AUDIT, OPEN_ITEMS | [ ] |

## Commit 1: import and plan

- [x] Copied the team repo's files at `f501e2a` into this repo (fresh history).
- [x] Toolchain check (see CLAUDE.md). No Android SDK, no Xcode, no CocoaPods.
- [x] Wrote CLAUDE.md, this file, competition/PROGRESS.md, competition/RULES_CHECKLIST.md.

## Known bugs to fix (commits 2–3)

- [ ] Session cannot be restored from the cookie alone (`frontend/app/providers.tsx` never saves the `/auth/me` user; expired logins look valid).
- [ ] Complaints are saved without verdict, fare difference or route, so priority is never high (`complaints/new/page.tsx`, `complaintController.js`).
- [ ] Scan page "Waiting time" input is never used.
- [ ] Only `/complaints/new` checks login; `proxy.ts` passes everything through.
- [ ] Mock-data interceptor in `lib/api.ts` makes failures look like success.
- [ ] Hard-coded JWT secret fallback (`utils/jwt.js`) and seed admin password (`scripts/seed.js`, README).
- [ ] Auth rate limit left at 1000; no request validation; Supabase packages unused.
- [ ] Fare logic duplicated in backend and frontend with no tests.
- [ ] `PORT` default in `server.js` is 5000 while everything else uses 5001.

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

Wait for approval of the plan, then commit 2 (backend hardening).
