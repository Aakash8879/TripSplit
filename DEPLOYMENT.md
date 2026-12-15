# TripSplit Production Deployment Guide

## 1. PostgreSQL Migration & Schema Overview

TripSplit's Prisma datasource (`prisma/schema.prisma`) is configured for **PostgreSQL**, with an initial migration generated at `prisma/migrations/0001_init/migration.sql`.

### Preserved Models & Constraints
- All 5 enums (`TripRole`, `MembershipStatus`, `ExpenseCategory`, `SplitMethod`, `SettlementStatus`)
- All 10 normalized models (`User`, `Trip`, `TripMember`, `Expense`, `ExpensePayer`, `ExpenseParticipant`, `ExpenseSplit`, `Settlement`, `ActivityLog`, `Invitation`)
- Integer minor-unit (`Int`) storage for all monetary values and basis-point (`percentageBps`) splits
- Composite unique constraints `[tripId, userId]` and `[tripId, idempotencyKey]`

### Applying Schema Migrations on a Fresh PostgreSQL Database
```bash
npx prisma migrate deploy
npx prisma generate
```

### Migrating Existing Data from SQLite (`prisma/dev.db`) to PostgreSQL
> **Important**: Changing `provider = "postgresql"` does **not** automatically migrate existing SQLite rows. Keep `prisma/dev.db` backed up before migrating data.

1. Make a safe backup of your existing SQLite database:
   ```bash
   cp prisma/dev.db prisma/dev.db.backup
   ```
2. Apply the PostgreSQL schema first:
   ```bash
   DATABASE_URL="postgresql://..." npx prisma migrate deploy
   ```
3. Use `pgloader` (recommended) or a one-off export/import script to copy rows in foreign-key order (`User` → `Trip` → `TripMember` → `Expense` → `ExpensePayer` / `ExpenseParticipant` / `ExpenseSplit` → `Settlement` → `ActivityLog` → `Invitation`):
   ```bash
   pgloader sqlite://./prisma/dev.db postgresql://user:password@host:5432/tripsplit
   ```

---

## 2. Production Environment Variables

Configure these variables in your hosting provider (Vercel, Railway, Render, Fly.io, etc.). Never commit `.env` or secrets to Git.

| Variable | Required | Description |
| --- | --- | --- |
| `DATABASE_URL` | Yes | PostgreSQL connection string (e.g. `postgresql://user:pass@host:5432/tripsplit?sslmode=require`) |
| `AUTH_SECRET` | Yes | Cryptographically random secret ≥ 32 chars (`openssl rand -base64 32`) |
| `NEXT_PUBLIC_APP_URL` | Yes | Canonical HTTPS origin (e.g. `https://tripsplit.yourdomain.com`) used for invitation links |

---

## 3. Deploying to Vercel (or Node.js Host)

1. Provision a managed PostgreSQL database (Neon, Supabase, Railway, or AWS RDS).
2. Set `DATABASE_URL`, `AUTH_SECRET`, and `NEXT_PUBLIC_APP_URL` in Vercel Project Settings → Environment Variables.
3. Run migrations against production PostgreSQL:
   ```bash
   npx prisma migrate deploy
   ```
4. Build configuration:
   - **Install Command**: `npm ci` (runs `postinstall`: `prisma generate`)
   - **Build Command**: `npm run build`
   - **Health Check**: `GET /api/health` (verifies database connectivity via `SELECT 1`)

---

## 4. Production Security Configuration

- **Cookies**: `HttpOnly`, `SameSite=Lax`, `Secure: true` in `NODE_ENV === "production"`, 14-day HS256 JWT (`jose`).
- **Passwords**: bcrypt hashes, 8-character minimum for new passwords. Recovery codes are random (80 bits), stored only as SHA-256 hashes, and work once. Resetting a password signs out every other session.
- **Rate Limiting**: `src/lib/rate-limit.ts` enforces 15 requests/minute/IP on `/api/auth/login` and `/api/auth/register`, and 10 on `/api/auth/reset-password`. For multi-instance deployments, replace the in-memory `Map` with Redis (e.g. Upstash Ratelimit).
- **Invitations**: Tokens use 24-byte `crypto.randomBytes`, expire after 7 days, enforce `invitation.email` if specified, and build URLs from `NEXT_PUBLIC_APP_URL` (falling back to request `host`).
- **Receipt URLs**: Validated to allow only `http://` and `https://` schemes.

---

## 5. Receipt Storage Evaluation (Optional Post-Launch Enhancement)

Currently, TripSplit supports optional validated `http(s)://` receipt image URLs without requiring a paid object-storage service. When ready to add direct file uploads:
- **Recommended Storage**: Cloudflare R2, AWS S3, or Vercel Blob (all require external account/credentials).
- **Upload Constraints**: Allow only `image/jpeg`, `image/png`, `image/webp`; enforce a 5 MB max file size.
- **Authorization**: Generate presigned upload URLs only inside an authenticated `requireTripMember` route, and serve private receipts through an authorized proxy route rather than public bucket URLs.

---

## 6. Database Backup & Recovery

- **Managed PostgreSQL**: Enable automated daily snapshots and Point-in-Time Recovery (PITR).
- **Manual Logical Backup**:
  ```bash
  pg_dump "$DATABASE_URL" | gzip > "tripsplit_$(date +%F).sql.gz"
  ```
- **Restore**:
  ```bash
  gunzip -c tripsplit_YYYY-MM-DD.sql.gz | psql "$DATABASE_URL"
  ```
