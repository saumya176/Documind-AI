# DocuMind AI — Production Deployment Guide

This guide walks through deploying **DocuMind AI** with:
- **Backend:** Render (Node.js / Express)
- **Frontend:** Vercel (React / Vite)
- **Database & Vector Store:** MongoDB Atlas (with Atlas Vector Search)
- **AI Engine:** Google Gemini API (server-side only)

---

## Repository Structure

```text
Documind-AI/
├── backend/              # Express API, RAG pipeline, Gemini integration, MP4 export
│   ├── package.json      # scripts: start, dev, test, init:vector-index, migrate:vectors
│   ├── server.js         # Entry point (binds 0.0.0.0:PORT)
│   └── .env.example
├── client/               # React + Vite + Tailwind frontend
│   ├── package.json      # scripts: dev, build, preview
│   ├── vercel.json       # SPA route rewrites
│   └── .env.example
└── DEPLOYMENT.md
```

> **Note on Ephemeral Filesystem & Storage:**
> DocuMind AI extracts text, splits documents into semantic chunks, generates 3072-dimensional Gemini embeddings, and persists all document metadata and chunks inside **MongoDB Atlas** (`pdfs` and `embeddedchunks` collections). Temporary uploaded files and temporary MP4 export frames are written to ephemeral temp storage and deleted immediately after processing.
> If you later add a feature to download or preview the *original raw uploaded binary file* (PDF/DOCX/PPTX), connect an external object store such as **Cloudflare R2**, **AWS S3**, or **Google Cloud Storage** instead of Render's local disk.

---

## A. MongoDB Atlas Setup (Database & Vector Search)

1. **Create / Open your Cluster:**
   - Log in to [MongoDB Atlas](https://cloud.mongodb.com/).
   - Create a database user with **Read and write to any database** permissions.
   - Under **Network Access**, add `0.0.0.0/0` (required for Render's dynamic outbound IPs) or configure Render static outbound IPs on paid plans.
   - Copy your SRV connection string (`mongodb+srv://<username>:<password>@<cluster>.mongodb.net/pdf-chatbot?retryWrites=true&w=majority`).
     > If your password contains special characters (`@`, `:`, `/`, `#`, `%`), URL-encode them (e.g. `@` → `%40`).

2. **Create the Atlas Vector Search Index:**
   - After deploying or running the backend once against Atlas, initialize the 3072-dimensional vector index by running:
     ```bash
     cd backend
     npm run init:vector-index
     ```
   - Alternatively, create it manually in **Atlas → Atlas Search → Create Search Index → JSON Editor** on collection `embeddedchunks` (index name: `vector_index`):
     ```json
     {
       "fields": [
         {
           "type": "vector",
           "path": "embedding",
           "numDimensions": 3072,
           "similarity": "cosine"
         },
         {
           "type": "filter",
           "path": "userId"
         },
         {
           "type": "filter",
           "path": "pdfId"
         }
       ]
     }
     ```
   - Note: If `$vectorSearch` is still building or unavailable, `vectorStore.js` automatically falls back to database-scoped cosine similarity + keyword RRF search so queries continue to work.

---

## B. Render Backend Deployment

1. **Create a Web Service on Render:**
   - Go to [Render Dashboard](https://dashboard.render.com/) → **New +** → **Web Service**.
   - Connect your GitHub repository (`saumya176/Documind-AI`).
   - Select the branch you want to deploy (e.g. `production-ready` or `main` once merged).

2. **Configure Service Settings:**
   - **Root Directory:** `backend`
   - **Runtime:** `Node` (Node `>=20.9.0`, configured via `backend/package.json` `"engines"`)
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/health` (also available at `/api/health`)

3. **Set Required Backend Environment Variables (Render → Environment):**

   | Variable | Required | Example / Value | Notes |
   | --- | --- | --- | --- |
   | `NODE_ENV` | Yes | `production` | Enables strict CORS, startup env validation, and production error redaction |
   | `MONGO_URI` | Yes | `mongodb+srv://...` | MongoDB Atlas SRV URI |
   | `JWT_SECRET` | Yes | *(64-char random hex)* | Generate with `openssl rand -hex 32` |
   | `GEMINI_API_KEY` | Yes | `AIza...` | Google Gemini API key (backend only) |
   | `FRONTEND_URL` | Yes | `https://your-app.vercel.app` | Exact Vercel production origin (no trailing slash) |
   | `CORS_ORIGINS` | Optional | `https://preview-1.vercel.app` | Comma-separated extra allowed origins |
   | `ATLAS_VECTOR_INDEX` | Recommended | `vector_index` | Must match Atlas Vector Search index name |
   | `GEMINI_MODEL` | Recommended | `gemini-3.5-flash-lite` | Chat, query expansion, and research synthesis model |
   | `GEMINI_LESSON_MODEL` | Recommended | `gemini-3.5-flash-lite` | 8-stage presentation generation model |
   | `GEMINI_EMBEDDING_MODEL` | Recommended | `gemini-embedding-001` | 3072-dimension embedding model |
   | `MAX_FILE_SIZE` | Optional | `26214400` | 25 MB upload limit per file |
   | `MIN_SIMILARITY` | Optional | `0.25` | Minimum cosine similarity threshold |
   | `TOP_K` | Optional | `8` | Default retrieved chunks per chat query |

   > Do **not** hardcode `PORT` unless required; Render automatically injects `PORT` and `server.js` binds to `0.0.0.0:PORT`.

4. **Deploy & Verify Backend Health:**
   - Click **Create Web Service**.
   - Once live, visit `https://<your-render-service>.onrender.com/health`.
   - Expected response (`200 OK`):
     ```json
     {
       "ok": true,
       "status": "healthy",
       "database": "connected",
       "uptime": 12,
       "timestamp": "2026-..."
     }
     ```

---

## C. Vercel Frontend Deployment

1. **Import Project on Vercel:**
   - Go to [Vercel Dashboard](https://vercel.com/) → **Add New…** → **Project**.
   - Import `saumya176/Documind-AI` from GitHub.

2. **Configure Project Settings:**
   - **Root Directory:** `client`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`

3. **Set Required Frontend Environment Variables (Vercel → Settings → Environment Variables):**

   | Variable | Required | Example / Value | Notes |
   | --- | --- | --- | --- |
   | `VITE_API_BASE_URL` | Yes | `https://your-backend.onrender.com` | Render backend origin (no trailing slash, no `/api`) |

   > Note: This project uses custom JWT authentication stored in the browser and verified against MongoDB—no Firebase configuration is used or required.

4. **SPA Routing (`client/vercel.json`):**
   - `client/vercel.json` is already included with:
     ```json
     {
       "rewrites": [
         { "source": "/(.*)", "destination": "/index.html" }
       ]
     }
     ```
   - This ensures refreshing `/chat`, `/research`, `/lesson`, `/login`, or `/register` serves `index.html` instead of a 404.

5. **Deploy Frontend:**
   - Click **Deploy** and note your production domain (e.g., `https://documind-ai.vercel.app`).

---

## D. Final Integration & Verification

1. **Connect Vercel Frontend to Render Backend (CORS):**
   - Copy your exact Vercel URL (e.g. `https://documind-ai.vercel.app`).
   - In Render → **Environment**, set `FRONTEND_URL=https://documind-ai.vercel.app` (and add any preview domain to `CORS_ORIGINS` if needed).
   - Trigger a manual redeploy on Render if you updated `FRONTEND_URL` after the initial deploy.

2. **End-to-End Production Smoke Tests:**
   - **Health Check:** `curl https://<your-backend>.onrender.com/health` → `200 OK` with `"database": "connected"`.
   - **Registration & Login:** Open your Vercel URL, register a new user, refresh `/chat` (verifies SPA rewrite + `/api/auth/me`).
   - **Document Upload & Indexing:** Upload a `.pdf`, `.docx`, `.pptx`, `.xlsx`, `.csv`, and `.txt` file; confirm SSE progress reaches 100% and document appears in the Knowledge Base.
   - **Chat & Citations:** Ask a question about the uploaded document and verify grounded answer + page/slide/sheet/section citations.
   - **AI Research Mode:** Select 2+ documents on `/research`, run research, and click **Run Evidence Verification**.
   - **Lesson Studio & Video Export:** On `/lesson`, generate a 2-minute presentation, test browser TTS narration playback, and click **Export Video (MP4)** to verify downloadable `.mp4` generation.
   - **Tenant Isolation:** Register a second account and verify neither account can see or query the other's documents.

---

## E. Troubleshooting Common Deployment Errors

| Symptom | Likely Cause | Fix |
| --- | --- | --- |
| `Origin ... not allowed by CORS` | `FRONTEND_URL` missing, has a trailing `/`, or uses a preview URL | Set `FRONTEND_URL=https://your-app.vercel.app` without trailing `/`; add preview URLs to `CORS_ORIGINS` |
| `404 NOT_FOUND` on page refresh (`/chat`, `/lesson`) | Missing Vercel SPA rewrite | Ensure Root Directory is `client` so `client/vercel.json` is applied |
| `503 Service Unavailable` on `/health` | MongoDB Atlas IP whitelist or invalid `MONGO_URI` | Allow `0.0.0.0/0` in Atlas Network Access and verify URL-encoded credentials in `MONGO_URI` |
| Requests time out on first load | Render free-tier cold start (~30–50s) | Retry after 30s; `client/src/services/api.js` keeps session tokens intact during cold-start timeouts |
| `GEMINI_API_KEY is missing` or 403/429 | Key missing or quota exceeded on Gemini | Set `GEMINI_API_KEY` in Render Environment and check Google AI Studio quota |
| `canvas` install error on Render | Node version mismatch | Ensure Render uses Node `>=20.9.0` (configured in `backend/package.json` `engines`) |
| MP4 export has no spoken voice on Linux | Render Linux container has no Windows SAPI or `espeak-ng` | Video exports succeed cleanly with timed audio tracks; for spoken audio inside exported MP4s on Linux, deploy via a Dockerfile with `espeak-ng` installed |
