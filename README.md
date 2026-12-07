# AutoFair

AutoFair is an Android app and a command center for Mumbai auto-rickshaw passengers and the RTO.

- **Passengers** see the official fare before they ride and point the camera at the meter to check it. They can scan an auto's number plate to see its record, report a driver in one tap, and send an SOS. It works in English, हिंदी and मराठी.
- **The RTO** (on a laptop) gets SOS alerts and reports live on a map, sends help in one click, and sees repeat offenders, hotspots and analytics. It can download **digitally signed PDF reports** to hand to the police.

| Home | Ride | Meter scan | Verdict | Check auto | Hindi |
|---|---|---|---|---|---|
| ![](docs/screenshots/app-home.jpg) | ![](docs/screenshots/app-ride.jpg) | ![](docs/screenshots/app-scan-meter.jpg) | ![](docs/screenshots/app-verdict.jpg) | ![](docs/screenshots/app-check-auto.jpg) | ![](docs/screenshots/app-hindi.jpg) |

![Command center](docs/screenshots/cc-command-center.jpg)

---

## 1. Get the app on a phone

1. Download **AutoFair.apk**: either the [latest release](https://github.com/SanikaLobo/Autofair_TISD/releases/latest) on this repo, or the copy sent on WhatsApp.
2. If an older AutoFair is installed, **uninstall it first**.
3. Open the APK on the phone. Allow "Install unknown apps" for Chrome, WhatsApp or Files if asked. If Play Protect shows a warning, tap **More details → Install anyway**.
4. Log in with **any 10-digit number**. There is no OTP in the demo build.

The app works on its own with sample data. To send real SOS alerts and reports to the RTO, connect it to the command center (next section).

## 2. Run the command center on a laptop

**You need:** [Node.js 22.18 or newer](https://nodejs.org) (24 LTS is fine) and git. You don't need MongoDB: the demo server runs its own database.

```bash
git clone https://github.com/SanikaLobo/Autofair_TISD.git
cd Autofair_TISD
./start-command-center.sh          # Mac / Linux
```

The first run installs everything, which takes a few minutes. The script then:

- starts the backend on port **5001** and the dashboard on port **3005**
- loads realistic sample data (40 reports, SOS alerts, repeat offenders) if the database is empty
- prints the laptop's address and opens the dashboard at http://localhost:3005/login/admin

**Login:** `admin@autofair.demo` / `AutoFair@2026`

**On Windows**, run these in two terminals instead of the script:

```bash
cd backend  && npm install && node scripts/demo-server.js
cd frontend && npm install && set NEXT_PUBLIC_API_URL=http://localhost:5001/api && npx next dev -p 3005
```

Find the laptop's address with `ipconfig`: it's the "IPv4 Address" under Wi-Fi.

### Connect the phone

1. Put the phone and laptop on the **same network**. The phone's hotspot is the most reliable: college and guest Wi-Fi often block devices from talking to each other.
2. In the app: **Account → Command center** → type the laptop's address (e.g. `192.168.1.5`) → **Connect**.
3. Press SOS on the phone. A red pop-up appears on the laptop with a beep. Click **Send help**.

**"Can't reach it"?**

- Open `http://<laptop-address>:5001/health` in the phone's Chrome. It must say "AutoFair API is running".
- If it doesn't load, turn off the Mac firewall (System Settings → Network → Firewall) or allow "node". Better still, use the phone's hotspot.
- Re-check the address with `ipconfig getifaddr en0` (Mac). It changes when you switch networks.

**Reset the sample data:** stop the script, delete `backend/data/demo-db`, and start it again.

## 3. What's in it

**App (Android, `frontend/`)**

- **Home:** "Where to?", big shortcuts (Check auto, Scan meter, Report, Hotspots), the official tariff and recent rides.
- **Ride:** map, destination search (works offline for well-known places), fair fare and range, a waiting-time slider, night fare (+25%, 12 to 5 AM IST), a pickup/drop swap, "Start ride" with a live share link, and hotspots (tap a circle for details).
- **Scan meter:** reads the meter by itself from the camera, like scanning a UPI QR. It has zoom and flash, plus "Choose a photo" and "Type the fare".
  - It uses our own LED meter reader: offline, on the phone, in a background thread.
  - On 15 real meter photos it read **13 correctly and 0 wrongly**. When it isn't sure, it asks you to type the fare.
  - If the app wasn't tracking the ride, it asks "Where did you get in?" and uses your current position as the drop.
- **Verdict:** Fair, Slightly high, Suspicious or Likely overcharged, with the fare receipt and a one-tap report.
- **Check auto:** live number-plate scan (ML Kit, on the phone). It handles one-line and two-line plates, plates turned sideways, and sticker numbers near the plate. It shows the auto's rating, complaints and refusals.
- **Report a driver:** type of problem, plate, note or voice, up to 3 photos (camera or gallery) and the location.
- **SOS:** location and battery level go to the command center, and the SMS app opens to your emergency contacts.

**Command center (web, same Next.js app under `/admin`)**

- **Overview:** live map, a "Needs attention" list with **Send help**, Call and Mark safe, and the latest reports.
- **Live pop-ups:** a new SOS or report appears at the top right instantly.
- **Pages:** SOS alerts, Reports (with photos), Repeat offenders, Hotspots, Analytics, Closed cases and Passengers.
- **Signed PDFs:**
  - Available for all repeat offenders, as a full dossier per auto, or for a single report. CSV export is still there too.
  - Each PDF carries a document ID, an IST timestamp, an "AutoFair Authorised" watermark, and an Ed25519 signature with a QR code.
  - Anyone can check a PDF at `/verify?id=<document ID>`.
  - The signing key is created on the laptop at `backend/data/signing-key.json` and is never committed.

**Fare rules** (MMRTA, from 1 Sep 2026; all in `frontend/lib/fare.ts` and `backend/utils/fare.js`):

| Rule | Value |
|---|---|
| First 1.5 km | ₹27 |
| Every km after | ₹18.22 |
| Waiting | ₹1 per 80 s |
| Night (12–5 AM) | +25% |
| Rounding | Rounded up |

The fair range is ±10%. Verdicts are by how much the meter is above the fair fare:

| Meter vs fair fare | Verdict |
|---|---|
| Up to 10% above | Fair |
| Up to 20% above | Slightly high |
| Up to 40% above | Suspicious |
| More than 40% above | Likely overcharged |

## 4. For developers

```
backend/     Express 4 + MongoDB (Mongoose 8) + Socket.IO, port 5001
  scripts/   demo-server.js (built-in database + sample data), demo-data.js, seed.js
  routes/    auth, users, complaints, fare, sos, ocr, admin, insights, trips, plates, verify (signed PDFs)
frontend/    Next.js 16 (App Router, static export) + Capacitor 9 for Android
  app/(user)/   dashboard, ride, scan, fare/verify, plate, history, profile
  app/(admin)/  command center
  lib/          fare.ts, meterReader.ts (LED meter OCR), plate.ts, signedPdf.ts, api.ts, ...
  android/      native project + our plugin (ML Kit text, ride service, auto-detect, widget)
competition/ Avishkar material
```

**Run against a real MongoDB** (instead of the demo server):

```bash
cd backend && cp .env.example .env    # set MONGODB_URI and JWT_SECRET
npm install && npm run seed && npm run dev
cd frontend && npm install && npm run dev   # http://localhost:3000
```

**Tests:** `cd frontend && npm test` (fare engine, plate reader). `cd backend && npm test` needs `mongod` installed.

**Build the APK:**

- Every push to `main` builds it on GitHub Actions and publishes it as the **latest release** (see the Actions tab).
- To build it yourself (needs JDK 21 and the Android SDK):

  ```bash
  cd frontend
  NEXT_PUBLIC_DEMO_MODE=true NEXT_PUBLIC_API_URL=https://demo.invalid/api CAP_DEV=true npm run build:mobile
  npx cap sync android && cd android && ./gradlew assembleDebug
  # → android/app/build/outputs/apk/debug/app-debug.apk
  ```

**Rules:** never commit `.env`, keystores, `backend/data/` or passwords. Run `npm run lint` and `npm run build` in `frontend` before pushing.
