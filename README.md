# HikerPPL

> **Status: active.**

One installable map for the group — see your own location and the leader's live route, even offline.

A progressive web app (PWA) served from GitHub Pages. The leader live-publishes their track; every
member sees that route alongside their own GNSS position and heading. Works without signal: the app
shell and OSM-based tiles are cached, and the last-published route stays on screen.

## Architecture

- **Static PWA** (Vite + TypeScript + Leaflet) on GitHub Pages — no app-store review, installable,
  self-updating via the service worker.
- **Firebase Realtime Database** backend — the leader writes today's track/waypoints, members subscribe;
  a scheduled Cloud Function wipes the previous day's data at 03:00 Europe/London.
- **Map layers** (all raster):
  - OpenTopoMap — the default: contours + OSM footpaths, tile-cached.
  - OSM base + Waymarked Trails hiking overlay — the offline fallback, tile-cached.
  - Ordnance Survey Maps API, `Outdoor_3857` style — optional (needs an OS key), online-only.

Module specs live beside each module under `src/*/SPEC.md`; the architecture is in `architecture.md`.

## Local development

```bash
npm install
cp .env.example .env   # then fill in the values below
npm run dev            # dev server
npm run build          # type-check + production bundle
```

Without any env values the app still runs: the OS layer is hidden and live sync is disabled.

## Environment variables

| Variable | Purpose | Required |
| --- | --- | --- |
| `VITE_OS_MAPS_API_KEY` | Ordnance Survey Maps API key | No — hides the OS layer when absent |
| `VITE_FIREBASE_API_KEY` | Firebase web app config | No — disables live sync when absent |
| `VITE_FIREBASE_AUTH_DOMAIN` | Firebase web app config | No |
| `VITE_FIREBASE_DATABASE_URL` | Realtime Database URL | No |
| `VITE_FIREBASE_PROJECT_ID` | Firebase project id | No |
| `VITE_LEADER_EMAIL` | Fixed email of the shared leader account (sign-in identifier) | No — disables leader sign-in when absent |

## Deployment

The site is live at **https://scaledsimplicity.co.uk/hikerppl/** (repo is public; GitHub Pages uses the
GitHub Actions source). `deploy-pages.yml` builds on every push to `main`; `deploy-firebase.yml` deploys
the security rules and the wipe function.

### 1. Ordnance Survey maps (OS Maps API)

- At [osdatahub.os.uk](https://osdatahub.os.uk), create an API project and add the **OS Maps API**
  (raster) — *not* the OS Vector Tile API or OS NGD API – Tiles (those are vector and need MapLibre).
- Create an **API Key** (not OAuth2) for that project.
- The app uses the **`Outdoor_3857`** layer (Web Mercator Outdoor style). To change the look, edit the
  layer name in `src/map/map.ts` — options are `Outdoor_3857`, `Road_3857`, `Light_3857`.
  (`Leisure_*` is British National Grid only and cannot sit beside the Web Mercator OSM base.)
- Add the key as the `OS_MAPS_API_KEY` GitHub secret (and as `VITE_OS_MAPS_API_KEY` in `.env`).

The free **OS OpenData** plan is enough for the OS OpenData layers in these styles.

### 2. Firebase (live sync + 3am wipe)

1. Create a project at [console.firebase.google.com](https://console.firebase.google.com) and enable
   **Realtime Database**.
2. In **Authentication**, add the leader as an email/password user, then copy that user's **UID**.
3. Replace `LEADER_UID` in `database.rules.json` with that UID.
4. Replace `hikerppl` in `.firebaserc` with your project id.
5. From **Project settings → Your apps → web app**, copy `apiKey`, `authDomain`, `databaseURL`, and
   `projectId` into the `VITE_FIREBASE_*` GitHub secrets.
6. Create a **service account** for deploys and add its JSON key as the `FIREBASE_SERVICE_ACCOUNT`
   secret:
   - GCP Console → **IAM & Admin → Service Accounts → Create service account** (name e.g.
     `firebase-deploy`).
   - Grant it **Firebase Admin** and **Service Account User**.
   - **Keys → Add key → JSON** to download the key file.
   - Store the key file's *entire JSON contents* as the `FIREBASE_SERVICE_ACCOUNT` secret.

### 3. GitHub secrets

| Secret | Used by | Source |
| --- | --- | --- |
| `OS_MAPS_API_KEY` | `deploy-pages.yml` | OS Data Hub API key |
| `VITE_FIREBASE_API_KEY` | `deploy-pages.yml` | Firebase web app config |
| `VITE_FIREBASE_AUTH_DOMAIN` | `deploy-pages.yml` | Firebase web app config |
| `VITE_FIREBASE_DATABASE_URL` | `deploy-pages.yml` | Firebase web app config |
| `VITE_FIREBASE_PROJECT_ID` | `deploy-pages.yml` | Firebase web app config |
| `VITE_LEADER_EMAIL` | `deploy-pages.yml` | The shared leader account's email (login identifier) |
| `FIREBASE_SERVICE_ACCOUNT` | `deploy-firebase.yml` | GCP service account JSON key (whole file) |

The `VITE_*` values are baked into the client bundle at build time. That is by design for a static PWA:
the Firebase `apiKey`/`databaseURL`/`projectId` are not secrets (data is protected by the security
rules), and the leader password is entered at publish time, never shipped.

### 4. Re-run a deploy

```bash
git push origin main            # or
gh workflow run deploy-pages.yml
gh workflow run deploy-firebase.yml
```

## The leader

The leader uses the **Android app** (below) and signs in with a **Name** and **Password** (the shared
leader credential). Once signed in, the toolbar gains leader controls:

- **Broadcast** — start a hike (enter a hike name), which streams the leader's live track and waypoints
  to everyone. Members get a "`hike` with `leader`" prompt and can *show* or *dismiss* it.
- **Notice** — sends a short text notice that pops up for the followed hike's members.

Followers use the browser PWA (read-only): their own position plus the leader's track, waypoints and
notices.

## Leader Android app (POC)

The leader build wraps the same PWA in Capacitor and adds background location tracking, so the leader's
track keeps recording while the app is backgrounded or the screen is off. The APK can be built entirely
from the command line — no Android Studio needed.

### One-time setup

1. Install a **JDK 17** (e.g. https://adoptium.net).
2. Download the **Android SDK command-line tools**
   (https://developer.android.com/studio#command-line-tools-only) and unzip so that `sdkmanager` is at
   `C:\android-sdk\cmdline-tools\latest\bin\sdkmanager.bat`.
3. Install the SDK packages and accept licences (PowerShell):

   ```powershell
   $env:ANDROID_HOME = "C:\android-sdk"
   cd C:\android-sdk\cmdline-tools\latest\bin
   .\sdkmanager.bat "platform-tools" "build-tools;34.0.0" "platforms;android-34"
   .\sdkmanager.bat --licenses
   ```

4. Create `android\local.properties` (gitignored):

   ```properties
   sdk.dir=C:/android-sdk
   ```

### Build the APK

```powershell
cd D:\proj\HikerPPL
npm install
npm run build:leader        # builds the web app with leader features + background tracking
npx cap sync                # copies the web build + plugins into android/
cd android
.\gradlew.bat assembleDebug
```

The APK is at `android\app\build\outputs\apk\debug\app-debug.apk`. Copy it to the leader's phone, tap it,
and allow "install unknown apps".

Notes:
- The first Gradle run downloads Gradle 8.2.1 and dependencies, so it takes a few minutes.
- The leader app needs the Firebase `VITE_*` values in `.env` at build time (the same values as the PWA).
- Background tracking writes via the app's Firebase SDK (Android keeps the WebView JS running in the
  background with a foreground service). If a device aggressively freezes background apps, whitelist
  HikerPPL in its battery settings.
