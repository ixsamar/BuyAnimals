# BuyAnimalsBackend (Unified Python + FastAPI + SQLite / PostgreSQL Server)

A free Python FastAPI backend that stores all animal listings, report history, custom categories, user profiles, and binary animal/profile photos in:
- **Local SQLite (`buyanimals.db`)** when running locally without `DATABASE_URL`
- **Free PostgreSQL (`DATABASE_URL`)** when deployed to live hosting (such as Render + Render PostgreSQL or Neon/Supabase), so data and photos persist across restarts and redeploys

It serves both the `/api/*` endpoints and the built `BuyAnimals/dist` React frontend from **one single server**.

---

## Option 1: Run Locally (Free SQLite)

1. Build the frontend (`BuyAnimals/dist`):
   ```bash
   cd BuyAnimals
   npm install
   npm run build
   ```

2. Start the unified Python server (`BuyAnimalsBackend`):
   ```bash
   cd ../BuyAnimalsBackend
   .venv/bin/python main.py
   ```
   (Or `.venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000`)

3. Open in your browser:
   - App (Frontend + APIs): `http://localhost:8000`
   - Dashboard: `http://localhost:8000/dashboard`
   - Interactive API docs: `http://localhost:8000/docs`

*(If running Vite separately during frontend development with `npm run dev` on `5173`, keep `.venv/bin/python main.py` running on `8000` — Vite proxies `/api` requests automatically.)*

---

## Option 2: Free Live Hosting on Render (HTTPS + Free PostgreSQL)

Render automatically gives your app an `https://...onrender.com` URL (required for browser GPS permission) and uses the included root [`render.yaml`](../render.yaml).

### Quick Deploy via Render Blueprint (`render.yaml`)
1. Push this repository (`BuyAnimals`, `BuyAnimalsBackend`, `render.yaml`) to GitHub.
2. Open **Render Dashboard -> New -> Blueprint** and select your repository.
3. Render automatically provisions:
   - Free **Web Service** (`buyanimals`) building `BuyAnimals` and running `BuyAnimalsBackend` on one server
   - Free **PostgreSQL** database (`buyanimals-db`) wired via `DATABASE_URL`

### Or Manual Web Service + Permanent Free PostgreSQL (Neon / Supabase)
*(Render's free PostgreSQL expires after 30 days unless upgraded. For a permanently free database, create a free Postgres database on [Neon](https://neon.tech) or [Supabase](https://supabase.com) and copy its connection string.)*

1. **New -> Web Service** on Render:
   - **Runtime**: Python 3
   - **Build Command**:
     ```bash
     cd BuyAnimals && npm install && npm run build && cd ../BuyAnimalsBackend && pip install -r requirements.txt
     ```
   - **Start Command**:
     ```bash
     cd BuyAnimalsBackend && uvicorn main:app --host 0.0.0.0 --port $PORT
     ```
2. Add **Environment Variable**:
   - `DATABASE_URL` = `postgresql://...` (your Neon / Supabase / Render PostgreSQL URL)
   - `RENDER` = `true`
3. Deploy — on first startup, `BuyAnimalsBackend` automatically creates the PostgreSQL tables and seeds all 30 categories and 60 sample listings + photos.

---

## Beta Notes
- **OTP Verification**: Beta mode uses **`1234`** for posting, deleting, and phone login. Real SMS OTP can be wired in later inside `BuyAnimalsBackend/main.py`.
- **Dashboard Access**: Available directly at `/dashboard` and from the admin phone profile (`6305784457`).
