# RouteWise

> **Plan Smarter. Travel Further.**

A full-stack MERN travel planning and itinerary management platform for organizing trips, mapping destinations, building daily itineraries, splitting group expenses accurately, collaborating with friends, and managing packing checklists.

## Tech Stack

- **Frontend:** React (Vite), React Router DOM, Axios, Context API, Recharts, React Leaflet, Lucide React, CSS3
- **Backend:** Node.js, Express.js, MongoDB Atlas / Mongoose, JWT Authentication, bcryptjs

## Local Development

### 1. Backend
```powershell
cd backend
cp .env.example .env
# Set MONGO_URI and JWT_SECRET in backend/.env
npm install
npm run dev
```

### 2. Frontend
```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

---

## Deployment (Render + Vercel)

### 1. Deploy Backend on Render
Create a **Web Service** on Render connected to this repository (or use the included `render.yaml` Blueprint):
- **Root Directory:** `backend`
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- **Health Check Path:** `/api/health`
- **Environment Variables:**
  - `NODE_ENV` = `production`
  - `MONGO_URI` = your MongoDB Atlas connection string
  - `JWT_SECRET` = strong random string
  - `CLIENT_URL` = your Vercel URL (e.g. `https://your-routewise-app.vercel.app`, comma-separated if multiple)

### 2. Deploy Frontend on Vercel
Import the repository on Vercel:
- **Root Directory:** `frontend`
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Environment Variables:**
  - `VITE_API_URL` = your Render backend URL + `/api` (e.g. `https://routewise-api.onrender.com/api`)

`frontend/vercel.json` is included so client-side routes (`/dashboard`, `/trips/:tripId`, etc.) rewrite cleanly to `/index.html`.
