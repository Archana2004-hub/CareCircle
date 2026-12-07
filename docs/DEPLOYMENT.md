# CareCircle Deployment, Testing & Android Build Guide

## 1. Backend Setup (`backend/`)
```bash
cd backend
cp .env.example .env
# Edit .env with your MONGODB_URI and JWT_SECRET
npm install
npm test
npm start
```
To create an admin user cleanly:
```bash
node src/scripts/seedAdmin.js
```

## 2. Mobile App Setup (`mobile/`)
```bash
cd mobile
npm install
npx expo start
```

---

## 3. External Credentials & Mock Modes
- **Twilio SMS & Voice (`TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`):** Required for real SMS and automated voice calls to Nokia/basic phones. When blank, CareCircle runs in clearly labelled `MOCK_SMS` / `MOCK_VOICE` mode.
- **Firebase Cloud Messaging (`FIREBASE_SERVICE_ACCOUNT_JSON`):** Optional; Expo push tokens work via Expo Push API, and missing tokens fall back to `MOCK_PUSH` + Socket.IO in-app notifications.
- **Cloudinary (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`):** Optional for caregiver verification file uploads; falls back to manual URLs or mock metadata.

---

## 4. Free Cloud Backend Deployment (MongoDB Atlas + Render)
1. **MongoDB Atlas:** Create a free M0 cluster, allow IP `0.0.0.0/0`, and copy `MONGODB_URI` (`.../carecircle?retryWrites=true&w=majority`).
2. **Backend on Render:** Push `CareCircle` to GitHub -> Render Dashboard -> **New Blueprint** (`render.yaml`) -> set `MONGODB_URI` -> deploy.
3. Update the API URL in the Android app (**Settings -> Backend API Server URL**) or rebuild with `EXPO_PUBLIC_API_URL=https://your-carecircle-api.onrender.com`.

---

## 5. Android APK & Play Store AAB Build
- **Standalone APK:** `CareCircle.apk` built via Gradle `assembleRelease`.
- **Expo EAS Production AAB:**
  ```bash
  cd mobile
  EXPO_PUBLIC_API_URL=https://your-carecircle-api.onrender.com eas build -p android --profile production
  ```
Before Google Play Store submission, upload the signed `.aab` in Google Play Console, complete the Data Safety form, and include CareCircle's non-medical coordination disclaimer.
