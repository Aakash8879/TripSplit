-- Sign-in moves from email to username. Existing emails are kept so current
-- users can still sign in with them; new accounts have no email.
ALTER TABLE "User" ADD COLUMN "username" TEXT;
ALTER TABLE "User" ADD COLUMN "recoveryCodeHash" TEXT;
ALTER TABLE "User" ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "User" ALTER COLUMN "email" DROP NOT NULL;

-- Backfill usernames from the part of the email before "@". Clashing or
-- too-short names get the end of the user id appended to stay unique.
WITH base AS (
  SELECT
    "id",
    "createdAt",
    left(regexp_replace(lower(split_part("email", '@', 1)), '[^a-z0-9_]', '_', 'g'), 20) AS name
  FROM "User"
),
ranked AS (
  SELECT "id", name, row_number() OVER (PARTITION BY name ORDER BY "createdAt", "id") AS rn
  FROM base
)
UPDATE "User" u
SET "username" = CASE
  WHEN r.rn = 1 AND length(r.name) >= 3 THEN r.name
  ELSE left(r.name, 11) || '_' || right(lower(u."id"), 8)
END
FROM ranked r
WHERE r."id" = u."id";

ALTER TABLE "User" ALTER COLUMN "username" SET NOT NULL;
CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
