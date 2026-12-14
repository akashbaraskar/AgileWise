# AgileWise — Production Deployment Guide (MongoDB Atlas, Render & Vercel)

> **Status Note:** Deployment configuration files (`render.yaml`, `client/vercel.json`, `.github/workflows/ci.yml`, `server/.env.example`, `client/.env.example`) are prepared and verified locally. Live cloud provisioning requires your Atlas, Render, and Vercel account credentials.

## 1. Prerequisites & Credential Rotation Notice
Before deploying, ensure:
1. You have rotated any credentials previously placed inside local `server/.env.example` (specifically your MongoDB Atlas user password, `JWT_SECRET`, and `GEMINI_API_KEY`).
2. Never commit `server/.env` or `client/.env`. Both are excluded via `.gitignore`.

## 2. MongoDB Atlas Production Setup
1. Create a dedicated production cluster & database (separate from any test database, e.g., database name `agilewise_prod`).
2. Create a least-privilege database user (`readWrite` scoped only to `agilewise_prod`).
3. Configure **Network Access** allowlists appropriately for Render outbound IPs (or restricted VPC peering / CIDR allowlist).
4. Enable Atlas automated snapshots/backups and verify indexes build automatically via Mongoose on boot.

## 3. Render Backend Deployment (`server/`)
Repository blueprint: [render.yaml](../render.yaml)
- **Root Directory:** `server`
- **Build Command:** `npm ci --omit=dev`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/v1/health` (returns HTTP `200` JSON with `database: 'connected'` without leaking configuration secrets)
- **Required Render Environment Variables:**
  - `NODE_ENV=production`
  - `PORT=5000` (Render binds dynamically via `process.env.PORT`)
  - `MONGO_URI=<your_atlas_production_connection_string>`
  - `JWT_SECRET=<cryptographically_random_64_char_secret>`
  - `JWT_EXPIRES_IN=7d`
  - `CLIENT_URL=<https://your-vercel-app.vercel.app>`
  - `CLIENT_ORIGIN=<https://your-vercel-app.vercel.app>`
  - `GEMINI_API_KEY=<your_server_only_gemini_api_key>`
  - `GEMINI_MODEL=gemini-3.5-flash-lite`
  - `GEMINI_TIMEOUT_MS=30000`
  - `AI_RATE_LIMIT_MAX=20`

## 4. Vercel Frontend Deployment (`client/`)
SPA configuration: [client/vercel.json](../client/vercel.json)
- **Root Directory:** `client`
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variables:**
  - `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api/v1`
- **SPA Routing:** `vercel.json` rewrites `/(.*)` to `/index.html` so refreshing nested routes (e.g., `/projects/:id/workflow/kanban`) never returns 404.

## 5. Deployment Troubleshooting
- **CORS 403:** Verify `CLIENT_URL` / `CLIENT_ORIGIN` on Render matches the exact HTTPS origin of your Vercel domain (no trailing slash).
- **Rate Limits Sharing Proxy IP:** `app.set('trust proxy', 1)` is configured in `server/app.js` for Render.
- **AI Endpoints Return 503:** Confirm `GEMINI_API_KEY` and supported `GEMINI_MODEL` are configured in Render's backend env vars.
