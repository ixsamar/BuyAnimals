# BuyAnimals

A mobile-first, responsive ReactJS marketplace for buying, selling, and adopting animals (cows, cats, hens, goats, dogs, birds, and more) nearby — for sale or for free. Powered by a unified **Python FastAPI + SQLite** backend (`BuyAnimalsBackend`) serving both the REST APIs and frontend from a single server.

## Tech Stack

- **Frontend (`BuyAnimals/`)**: Vite + React + Tailwind CSS + `lucide-react` + `leaflet` + `react-leaflet`
- **Backend & Free Database (`BuyAnimalsBackend/`)**: Python FastAPI + Uvicorn + SQLite (`buyanimals.db` storing listings, profiles, categories, reports, and binary images)
- **Geocoding**: OpenStreetMap Nominatim (free search & reverse-geocoding)

## Run Frontend & Backend in One Single Server

1. Build the React frontend:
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

3. Open **`http://localhost:8000`** in your browser.
   - All APIs are served under `http://localhost:8000/api/...` (Swagger docs at `http://localhost:8000/docs`).
   - All data and images are stored locally in `BuyAnimalsBackend/buyanimals.db`.

## Development Mode (Optional)

If running the Vite dev server separately with hot reload:
```bash
cd BuyAnimals
npm run dev
```
(Vite automatically proxies `/api` requests to `http://127.0.0.1:8000`.)
