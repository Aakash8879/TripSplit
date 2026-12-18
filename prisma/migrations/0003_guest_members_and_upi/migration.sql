-- Allow guest placeholder members (no username/password) and optional UPI IDs.
ALTER TABLE "User" ALTER COLUMN "username" DROP NOT NULL;
ALTER TABLE "User" ALTER COLUMN "passwordHash" DROP NOT NULL;
ALTER TABLE "User" ADD COLUMN "isGuest" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "User" ADD COLUMN "upiId" TEXT;

-- Allow invitations to target and claim a specific guest member on accept.
ALTER TABLE "Invitation" ADD COLUMN "guestUserId" TEXT;
CREATE INDEX "Invitation_guestUserId_idx" ON "Invitation"("guestUserId");
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_guestUserId_fkey" FOREIGN KEY ("guestUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
