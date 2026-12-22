# IdemVault — Frontend Dashboard

A React + Vite + Tailwind CSS fintech dashboard for the **IdemVault — Idempotent Payment Gateway** Spring Boot backend.

## Stack

- React 18 + Vite 6
- JavaScript (ESM)
- Tailwind CSS 3
- React Router 6
- Axios (centralized client in `src/services/api.js`)
- Lucide React
- Recharts
- React Hot Toast

## Backend API Integration

Integrates strictly with the existing Spring Boot endpoints without modifying backend code:

| Method | Path | Notes |
| --- | --- | --- |
| `POST` | `/accounts` | Creates a ledger account (`201 Created`) |
| `GET` | `/accounts/{id}/balance` | Fetches committed balance snapshot (`200 OK`) |
| `POST` | `/transactions` | Requires `Idempotency-Key` header (`201 Created` initial, `200 OK` Redis replay) |
| `GET` | `/v3/api-docs` | Used solely to check live backend availability |

Note: No `GET /transactions` or `GET /accounts` endpoints exist on the backend, so the dashboard does **not** fabricate transaction history or aggregate statistics.

## Quick Start

```bash
cd frontend
npm install
cp .env.example .env   # optional; defaults already proxy /api -> http://localhost:8081
npm run dev
```

Open `http://localhost:5173`.

## Production Build

```bash
npm run build
npm run preview
```

## CORS Strategy

Because the existing Spring Boot backend does not configure CORS headers, `vite.config.js` proxies `/api/*` to `http://localhost:8081` during `npm run dev` and `npm run preview`.

If you deploy the built `dist/` bundle separately from the backend, set `VITE_API_BASE_URL=https://your-backend-url` and enable CORS on Spring Boot allowing the `Idempotency-Key` header.
