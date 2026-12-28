# Hostinger Node.js Deployment Guide (`backend/`)

## 1. Hostinger App Settings (Node.js Web App / Cloud / VPS)
- **Root / Base Directory**: `backend`
- **Node.js Version**: `20.x` or `22.x` (`engines.node >= 20.0.0`)
- **Build Command**: `npm install --omit=dev`
- **Start Command / Entry File**: `npm start` (or startup file `server.js` / `src/server.js`)

## 2. Environment Variables on Hostinger
Add these in Hostinger's Environment Variables panel (do not upload `.env` publicly):

```env
NODE_ENV=production
HOST=0.0.0.0
MONGODB_URI=<your MongoDB Atlas connection string>
MONGODB_DB_NAME=Shreemaruti
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_USER=urbee.associate@gmail.com
SMTP_PASS=<your 16-char Gmail App Password>
MAIL_FROM=Urbee Associates <urbee.associate@gmail.com>
CORS_ORIGIN=
```
> Leave `CORS_ORIGIN` empty while testing both Netlify and mobile APK, or set it to comma-separated domains once deployed (e.g. `https://your-site.netlify.app`). Hostinger sets `PORT` automatically.

## 3. MongoDB Atlas Network Access
In MongoDB Atlas -> **Security -> Network Access**, make sure your cluster allows connections from Hostinger's outbound IP (or `0.0.0.0/0`), otherwise `database.connected` will be `false`.

## 4. Verify Live Backend
After deployment, open:
- `https://your-backend-domain.com/api/health` -> should return `"ok": true` and `"database": { "connected": true, "name": "Shreemaruti" }`

## 5. Connect Website & Android App
1. **Netlify (`frontend/`)**: Set `NEXT_PUBLIC_API_URL=https://your-backend-domain.com` in Netlify Environment Variables and redeploy.
2. **Android APK (`appfrontend/`)**: Set `EXPO_PUBLIC_API_URL=https://your-backend-domain.com` and `EXPO_PUBLIC_USE_MOCK=false` in `appfrontend/.env` (or EAS build env) before running `eas build -p android`.
