import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Do not add `pgbouncer=true` to DATABASE_URL: Neon's pooler supports prepared
 * statements, and the flag turns every query into 4 round trips.
 * Migrations use DATABASE_URL_UNPOOLED (directUrl).
 */
export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
