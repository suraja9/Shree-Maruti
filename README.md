# Shree-Maruti

Multi-platform repository sharing one **Node.js (Express)** backend across a **Next.js** web frontend and a **React Native (Expo)** Android app.

## Project Structure
- `backend/` — Shared Node.js + Express API server (`http://localhost:3000`, `GET /api/health`, `GET/POST /api/items`, `DELETE /api/items/:id`)
- `frontend/` — Next.js web frontend (`http://localhost:3001`, configured via `NEXT_PUBLIC_API_URL`)
- `appfrontend/` — React Native (Expo Go / EAS APK) Android app (configured via `EXPO_PUBLIC_API_URL` or in-app Settings)

## Run Locally

### 1. Start the Shared Backend (`backend/`)
```bash
cd backend
npm install
npm run dev
```

### 2. Start the Next.js Web Frontend (`frontend/`)
```bash
cd frontend
npm install
npm run dev
```
Open http://localhost:3001 (connects to `NEXT_PUBLIC_API_URL`, default `http://localhost:3000`).

### 3. Start the Mobile App (`appfrontend/`)
```bash
cd appfrontend
npm install
npx expo start
```

## Build Android APK (EAS)
```bash
cd appfrontend
npx eas-cli@latest build -p android --profile preview
```
