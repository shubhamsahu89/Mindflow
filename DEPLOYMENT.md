# Deploying Folio (Frontend, Backend & GitHub Actions)

Folio runs as a single full-stack Node.js 22 service (`server.ts`) that serves both the built React frontend (`dist/`) and the Gemini AI API routes (`/api/ai/*`).

## 1. Upload to GitHub (Automatic CI Build)
Push this repository to GitHub on the `main` branch. The included workflow at `.github/workflows/ci-deploy.yml` runs automatically and:
1. Installs dependencies (`npm ci`) and runs TypeScript checks (`npm run lint`).
2. Builds the frontend (`npm run build`) and uploads `dist/` as a downloadable artifact (`folio-web-dist`).
3. Boots the production Express server and verifies `/api/health` and `/`.
4. Verifies the production `Dockerfile` builds cleanly.

## 2. Option A — Deploy Full-Stack on Render (Easiest with GitHub)
1. In [Render](https://render.com), choose **New → Blueprint** and connect your GitHub repository.
2. Render automatically reads `render.yaml`.
3. Paste your `GEMINI_API_KEY` when prompted.
4. *(Optional)* To trigger deploys from GitHub Actions, add:
   - GitHub Secret: `RENDER_DEPLOY_HOOK_URL` (from Render Service → Settings → Deploy Hook)
   - GitHub Variable: `DEPLOY_TARGET=render`

## 3. Option B — Deploy Full-Stack on Google Cloud Run
1. Store your Gemini API key in Google Cloud Secret Manager (default secret name: `GEMINI_API_KEY`).
2. In your GitHub repo (**Settings → Secrets and variables → Actions**):
   - Add Secret: `GCP_SA_KEY` (service account JSON with Cloud Run Admin, Cloud Build Editor, Artifact Registry Writer, and Service Account User roles).
   - Add Variables:
     - `DEPLOY_TARGET=cloud-run`
     - `GCP_REGION=us-central1` *(or your preferred region)*
     - `CLOUD_RUN_SERVICE=folio-notes`
3. Push to `main` or run the workflow manually from the **Actions** tab.

## 4. Bundling Separately for Mobile (Capacitor / Static Frontend)
1. Deploy the backend first using Render or Cloud Run above.
2. On the backend host, set `ALLOWED_ORIGINS` if you also host a separate web domain (Capacitor origins `capacitor://localhost` and `https://localhost` are already allowed automatically).
3. In GitHub repo Variables (**Settings → Variables → Actions**), set:
   - `VITE_API_BASE_URL=https://your-deployed-backend-url`
4. Run the GitHub Actions workflow and download the `folio-web-dist` artifact (or run `npm run build` locally) to wrap `dist/` with Capacitor for Android/iOS.
