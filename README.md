# IZEON Assessment Server (Vercel + Neon)

## One-time setup
1. Create a Neon project. Copy the **pooled** string into `DATABASE_URL` and the **direct** string into `DIRECT_URL` (see `.env.example`).
2. Locally: `cp .env.example .env`, fill it in, then
   - `npm install`
   - `npm run db:push`  (creates tables in Neon)
   - `npm run seed`     (creates admin@izeon.com / admin123, colleges, questions — change the admin password right after)
3. Deploy: push to GitHub, import in Vercel, add env vars `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET`, `CORS_ORIGIN` (and optionally `ADMIN_RECOVERY_KEY`).

## Realtime proctoring (no WebSockets on Vercel)
- Student: `POST /api/assessment/report-malpractice` on tab switch; poll `GET /api/assessment/attempt/:id` every 3-5s (`proctor.isLocked / isDisqualified`, `attempt.status`).
- Student camera help: `POST /api/assessment/camera-help-request`; poll `GET /api/auth/me` for `allowWithoutCamera`.
- Admin: poll `GET /api/admin/pending-alerts` and `GET /api/admin/camera-requests`; act via
  `POST /api/admin/attempts/:id/give-chance`, `POST /api/admin/attempts/:id/reject`, `PATCH /api/admin/students/:id/camera-exemption`.
