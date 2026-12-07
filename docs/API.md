# CareCircle REST API & Socket.IO Documentation

Base URL (local): `http://localhost:5001/api`

All protected endpoints require `Authorization: Bearer <JWT_TOKEN>`.

## 1. Authentication (`/api/auth`)
- `POST /auth/register` — Register `family` or `caregiver`. Admin self-registration is blocked.
- `POST /auth/login` — Authenticate and receive JWT + user profile.
- `POST /auth/forgot-password` — Generates reset token (returns `devResetToken` in clearly labelled `MOCK_EMAIL` dev mode).
- `POST /auth/reset-password` — Reset password using token.
- `GET /auth/me` — Fetch current user.
- `PATCH /auth/me` — Update current user's name/phone.
- `POST /auth/fcm-token` — Register Expo/FCM push token.

## 2. Elderly Profiles (`/api/elderly`)
- `GET /elderly` — List profiles authorized for current user (`family`: owned; `caregiver`: assigned; `admin`: all).
- `POST /elderly` — Create profile (`family` / `admin`). Saving `medicalNotes` requires `consentGiven: true`.
- `GET /elderly/:id` — Get authorized elderly profile.
- `GET /elderly/:id/dashboard` — Aggregated dashboard (active schedules, today's medicine logs, upcoming appointments, latest wellness check-in, emergency contacts count, active bookings).
- `PATCH /elderly/:id` / `DELETE /elderly/:id` — Update or delete owned profile.

## 3. Medicines & Logs (`/api/medicines`)
- `GET /medicines/elderly/:elderlyId` — List schedules.
- `POST /medicines` — Create medicine schedule (`scheduleTimes: ["08:00", "20:00"]`).
- `PATCH /medicines/:id` / `PATCH /medicines/:id/status` (`active | paused | completed`) / `DELETE /medicines/:id`.
- `GET /medicines/logs/:elderlyId` — History of reminder deliveries and separate consumption confirmations.
- `POST /medicines/logs/:logId/confirm` — Confirm `taken | missed | skipped` separately from delivery.
- `POST /medicines/:id/trigger-reminder` — Dispatch reminder via `sms | voice | push` (or clearly labelled `mock` if keys absent).

## 4. Doctor Appointments (`/api/appointments`)
- `GET /appointments/elderly/:elderlyId`
- `POST /appointments`
- `PATCH /appointments/:id`
- `DELETE /appointments/:id`

## 5. Wellness Check-ins (`/api/wellness`)
- `GET /wellness/elderly/:elderlyId`
- `GET /wellness/summary/:elderlyId`
- `POST /wellness` — Family or assigned caregiver logs food, water, medicine confirmation, activities, and general wellness.

## 6. Caregivers & Bookings (`/api/caregivers`)
- `GET /caregivers` — Lists **admin-verified** caregivers only.
- `GET /caregivers/me` / `PUT /caregivers/me` / `POST /caregivers/me/documents` (`caregiver`).
- `POST /caregivers/bookings` (`family` requests booking with a verified caregiver).
- `GET /caregivers/bookings`
- `PATCH /caregivers/bookings/:id/respond` (`caregiver` accepts/rejects; acceptance assigns caregiver to elderly profile).
- `PATCH /caregivers/bookings/:id/visit` (`caregiver` updates `in_progress | completed` and care report).
- `POST /caregivers/bookings/:id/review` (`family` submits 1–5 rating and review).

## 7. Emergency Contacts & SOS (`/api/emergency`)
- `GET /emergency/contacts/:elderlyId` / `POST /emergency/contacts` / `DELETE /emergency/contacts/:id`
- `POST /emergency/sos` — Records SOS alert with optional permission-based coordinates, notifies registered contacts via SMS/Push, and emits `sos:triggered`.
- `GET /emergency/alerts` / `PATCH /emergency/alerts/:id/resolve`

## 8. Notifications & Complaints (`/api`)
- `GET /notifications` / `PATCH /notifications/:id/read` / `PATCH /notifications/read-all`
- `POST /complaints` / `GET /complaints/my`

## 9. Admin Portal (`/api/admin`) — `admin` role required
- `GET /admin/stats`, `GET /admin/users`, `PATCH /admin/users/:id/status`, `GET /admin/elderly`, `GET /admin/caregivers`, `PATCH /admin/caregivers/:id/verify`, `GET /admin/bookings`, `GET /admin/alerts`, `GET /admin/complaints`, `PATCH /admin/complaints/:id`.

## 10. Socket.IO Events
Authenticate handshake with `auth: { token }`.
- `notification:new`
- `medicine:confirmed`
- `medicine:missed`
- `booking:updated`
- `sos:triggered`
