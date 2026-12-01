# Deploying Folio (Frontend, Backend & GitHub Actions)

Folio runs as a single full-stack Node.js 22 service (`server.ts`) that serves both the built React frontend (`dist/`) and the Gemini AI API routes (`/api/ai/*`).

> **Security note:** Never put your real `GEMINI_API_KEY` in `.env.example` or commit it to GitHub. Always paste it directly into your hosting provider's Environment / Secrets settings.

---

## 1. Upload to GitHub (Automatic CI Build)
Push this repository to GitHub on the `main` branch. The included workflow at `.github/workflows/ci-deploy.yml` runs automatically and:
1. Installs dependencies (`npm install`) and runs TypeScript checks (`npm run lint`).
2. Builds the frontend (`npm run build`) and uploads `dist/` as a downloadable artifact (`folio-web-dist`).
3. Boots the production Express server and verifies `/api/health` and `/`.
4. Verifies the production `Dockerfile` builds cleanly.

---

## 2. Deploy Full-Stack to Render (Step-by-Step)

### Method A: One-Click Blueprint (Recommended — uses `render.yaml`)
1. **Push your code to GitHub** (public or private repo) with `render.yaml` at the root.
2. Go to [dashboard.render.com](https://dashboard.render.com) and sign in with GitHub.
3. Click **New +** (top right) → select **Blueprint**.
4. Choose your Folio GitHub repository and click **Connect**.
5. Render will detect `render.yaml` automatically (`folio-notes` web service, Node 22, build command `npm install --include=dev && npm run build`, start command `NODE_ENV=production node server.ts`, health check `/api/health`).
6. When prompted for **`GEMINI_API_KEY`**, paste your Gemini API key from Google AI Studio.
7. Click **Apply** (or **Create Blueprint**) and wait 2–3 minutes for the first build to finish.
8. Once the status turns **Live**, open your service URL (e.g. `https://folio-notes.onrender.com`):
   - Check `https://folio-notes.onrender.com/api/health` — it should return `{"ok":true}`.
   - Open `https://folio-notes.onrender.com` — Folio is live with working AI features on desktop and mobile!

### Method B: Manual Web Service Setup (If not using Blueprint)
1. In Render Dashboard, click **New +** → **Web Service** → connect your GitHub repo.
2. Fill in these exact settings:
   - **Name:** `folio-notes`
   - **Branch:** `main`
   - **Runtime:** `Node`
   - **Build Command:** `npm install --include=dev && npm run build`
   - **Start Command:** `NODE_ENV=production node server.ts`
   - **Instance Type:** `Free` (or Starter for always-on with no cold starts)
3. Open **Advanced** → set **Health Check Path** to `/api/health`.
4. Under **Environment Variables**, add:
   - `NODE_VERSION` = `22`
   - `NODE_ENV` = `production`
   - `GEMINI_API_KEY` = *(paste your real Gemini API key)*
   - `ALLOWED_ORIGINS` = *(leave blank for same-origin, or add comma-separated URLs if hosting a separate frontend)*
5. Click **Create Web Service**.

### Optional: Trigger Render Deploys from GitHub Actions
By default, Render already auto-deploys on every push to `main`. If you only want Render to deploy *after* GitHub Actions CI passes:
1. In Render: open your service → **Settings** → turn **Auto-Deploy** to **Off**.
2. In the same **Settings** page, copy your **Deploy Hook** URL.
3. In your GitHub repo → **Settings → Secrets and variables → Actions**:
   - Under **Secrets**, add `RENDER_DEPLOY_HOOK_URL` = *(your copied Render Deploy Hook URL)*.
   - Under **Variables**, add `DEPLOY_TARGET` = `render`.
4. Push to `main` (or trigger the workflow manually from the **Actions** tab with `deploy_target: render`).

---

## 3. Alternative — Deploy Full-Stack on Google Cloud Run
1. Store your Gemini API key in Google Cloud Secret Manager (default secret name: `GEMINI_API_KEY`).
2. In your GitHub repo (**Settings → Secrets and variables → Actions**):
   - Add Secret: `GCP_SA_KEY` (service account JSON with Cloud Run Admin, Cloud Build Editor, Artifact Registry Writer, and Service Account User roles).
   - Add Variables:
     - `DEPLOY_TARGET=cloud-run`
     - `GCP_REGION=us-central1` *(or your preferred region)*
     - `CLOUD_RUN_SERVICE=folio-notes`
3. Push to `main` or run the workflow manually from the **Actions** tab.

---

## 4. Using Render as Your Backend for a Bundled Mobile App (Step-by-Step)
If you want to bundle Folio's frontend into an Android APK / iOS app (e.g., with Capacitor) while keeping AI working securely:

1. **Deploy the backend to Render first** using **Step 2 (Method A or B)** above, and wait until the service shows **Live**.
2. **Copy your Render backend URL** from the top of the Render service dashboard (for example: `https://folio-notes.onrender.com`, with no trailing slash).
3. **Verify the backend API is reachable** by opening `https://folio-notes.onrender.com/api/health` in your browser and confirming `{"ok":true}`.
4. **Check CORS on Render** (no extra step needed for Capacitor!):
   - `server.ts` already allows `capacitor://localhost`, `ionic://localhost`, `https://localhost`, and `http://localhost`.
   - If you *also* host a separate static web frontend (e.g., Vercel or Netlify), go to Render → **Environment** and set `ALLOWED_ORIGINS` to your frontend URL (e.g., `https://my-folio.vercel.app`), then save & redeploy.
5. **Point GitHub Actions to your Render backend**:
   - Open your GitHub repo → **Settings → Secrets and variables → Actions → Variables** tab.
   - Click **New repository variable** and add:
     - **Name:** `VITE_API_BASE_URL`
     - **Value:** `https://folio-notes.onrender.com` *(your actual Render URL)*
6. **Build the mobile-ready frontend bundle in GitHub Actions**:
   - Go to the **Actions** tab → click **Build & Deploy Folio** → click **Run workflow**.
   - When the run finishes, scroll to **Artifacts** and download **`folio-web-dist`** (this contains the compiled `dist/` folder pre-wired to call your Render AI backend).
7. **Wrap `dist/` in Capacitor** (on your computer):
   - Unzip `folio-web-dist` into `dist/`, run `npx cap sync`, and build your Android `.apk` in Android Studio or iOS app in Xcode.
   - *(Note: On Render's Free tier, the server sleeps after 15 minutes of inactivity, so the first AI request after idle may take ~30–50 seconds to wake up.)*

---

## 5. Running Folio as a Mobile App (Two Options)

### Option A: Instant Mobile App via PWA (iPhone & Android — No APK Needed)
Folio is now a full Progressive Web App with offline note caching, app icons, and an in-app install button:
1. Open your live Render URL (`https://<your-service>.onrender.com`) on your phone.
2. **Android (Chrome):** Tap **Install App** in Folio's top bar (or Chrome menu → *Add to Home screen*).
3. **iPhone / iPad (Safari):** Tap **Install on iOS** in Folio's top bar, or tap Safari's **Share** button → **Add to Home Screen**.
4. Folio launches full-screen from your Home Screen like a native app and lets you read/edit notes offline.

### Option B: Build an Installable Android `.apk` Directly on GitHub Actions
You don't need Android Studio installed on your computer:
1. Push these updated files (including `.github/workflows/build-android-apk.yml`) to GitHub.
2. Open your GitHub repo → **Actions** tab → click **Build Android APK (Capacitor)** on the left.
3. Click **Run workflow**, paste your live Render URL (e.g., `https://folio-notes.onrender.com` with no trailing slash), and click **Run workflow**.
4. Wait ~3–4 minutes for the job to finish, then scroll down to **Artifacts** and download **`Folio-Android-APK`**.
5. Unzip **`Folio-Android.apk`**, transfer it to your Android phone, and tap it to install!

