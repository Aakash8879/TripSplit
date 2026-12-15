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

## Design

The interface borrows from Indian highways: green signboards carry balances, yellow-capped milestones stand for trips, and a trip's expenses run along a road, day by day. Colours live in `src/app/globals.css`; the lettering is Overpass, self-hosted in `src/app/fonts`.

The trip film (`src/components/trip-film`) is a [Remotion](https://remotion.dev) composition built from the trip's own expenses. It only downloads when someone opens it. Remotion is free for individuals and companies of up to 3 people; larger companies need a [licence](https://remotion.dev/license).

## PDF export

Every trip has a PDF, from its card or its page. The trip page also exports a statement between any two people: what each paid for the other, payments made, and what is left. Both come from `GET /api/trips/[tripId]/pdf`, built with [react-pdf](https://react-pdf.org) from `src/components/pdf`. Fonts in `src/assets/pdf-fonts` cover Latin and eight Indian scripts; emoji are left out.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build / serve |
| `npm run lint` | ESLint |
| `npx vitest run` | Unit tests (finance engine, validation, rate limiter, trip film and summary, two-person statement) |
| `npm run db:migrate:deploy` | Apply Prisma migrations |

Money is stored as integer minor units (paise/cents); splits are computed in `src/lib/finance/engine.ts`.

See [DEPLOYMENT.md](DEPLOYMENT.md) for production setup and the SQLite → PostgreSQL data migration.
