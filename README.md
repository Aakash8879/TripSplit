# TripSplit

Group trip expense tracking and settlement: log expenses, split them (equal / exact / percentage / unequal), see who owes whom, and record settlements.

**Stack:** Next.js (App Router), React, Prisma + PostgreSQL, Tailwind CSS, jose (JWT session cookie), Zod, Vitest.

## Local setup

```bash
npm install                 # runs `prisma generate`
cp .env.example .env        # set DATABASE_URL (PostgreSQL) and AUTH_SECRET
npx prisma migrate deploy   # apply migrations
npm run dev
```

## Accounts

People sign in with a username and password; no email is needed. Sign-up shows a one-time recovery code, which is the only way to reset a forgotten password (`/forgot-password`). Signed-in users can create a new code from the key icon. Accounts created before usernames can still sign in with their email.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint |
| `npx vitest run` | Unit tests (finance engine, validation, rate limiter) |
| `npm run db:migrate:deploy` | Apply Prisma migrations |

Money is stored as integer minor units (paise/cents); splits are computed in `src/lib/finance/engine.ts`.

See [DEPLOYMENT.md](DEPLOYMENT.md) for production setup and the SQLite → PostgreSQL data migration.
