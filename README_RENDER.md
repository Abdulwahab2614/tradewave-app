# Tradewave

Landing site + signup/login (`frontend`), trading dashboard (`dashboard`) and API (`backend`).

## Run locally (3 terminals)

1. **Backend**
   ```
   cd backend
   copy .env.example .env      (Windows)   /   cp .env.example .env
   ```
   Edit `.env`: put your real Atlas username + password in `MONGO_URL` (**no `< >` brackets**), set `AUTH_SECRET`.
   ```
   npm install
   npm run seed        # one time: adds sample holdings/positions
   npm run dev         # http://localhost:5000  (auto-restarts on code changes)
   ```
   Restart it after any `.env` change.
2. **Landing site:** `cd frontend && npm install && npm start`  -> http://localhost:3000
3. **Dashboard:** `cd dashboard && npm install && npm start` -> http://localhost:3001/dashboard/

Open http://localhost:3000, sign up, and you are taken to the dashboard.
In development both React apps proxy API calls to the backend on port 5000.

## Deploy on Render (one service, one domain)

1. Push to GitHub (`.env` is git-ignored).
2. Render -> New -> Blueprint, pick the repo (it reads `render.yaml`).
3. Set `MONGO_URL` in the Render environment settings. `AUTH_SECRET` is generated automatically.
4. Atlas -> Network Access: allow `0.0.0.0/0`.
5. Site is at `/`, dashboard at `/dashboard/`, API on the same domain.

## API

| Method | Path | Login required |
|---|---|---|
| POST | /auth/signup `{fullName,email,password}` | no |
| POST | /auth/login `{email,password}` | no |
| GET | /auth/me | yes |
| GET | /allHoldings, /allPositions, /allOrders | yes |
| POST | /newOrder `{name,qty,price,mode}` | yes |

Protected routes need the header `Authorization: Bearer <token>` (the dashboard adds it automatically).
