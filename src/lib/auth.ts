import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { env } from "@/lib/env";

const SESSION_COOKIE_NAME = "tripsplit_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 14; // 14 days

function getSecretKey(): Uint8Array {
  return new TextEncoder().encode(env.AUTH_SECRET);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface SessionPayload {
  userId: string;
  sessionVersion: number;
}

export async function createSessionToken(
  payload: SessionPayload
): Promise<string> {
  return new SignJWT({ v: payload.sessionVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.sub) {
      return null;
    }
    return {
      userId: payload.sub,
      // Sessions issued before versions existed count as version 0
      sessionVersion: typeof payload.v === "number" ? payload.v : 0,
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(payload: SessionPayload): Promise<void> {
  const token = await createSessionToken(payload);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export interface AuthenticatedUser {
  id: string;
  name: string;
  username: string;
  email: string | null;
  avatarUrl: string | null;
  upiId: string | null;
  hasRecoveryCode: boolean;
}

/** Finds a user by username, or by email for accounts that have one. */
export function userWhere(identifier: string) {
  return identifier.includes("@")
    ? { email: identifier }
    : { username: identifier };
}

export const getCurrentUser = cache(
  async (): Promise<AuthenticatedUser | null> => {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) {
      return null;
    }

    const session = await verifySessionToken(token);
    if (!session) {
      return null;
    }

    const user = await prisma.user.findUnique({
      where: { id: session.userId },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        avatarUrl: true,
        upiId: true,
        isGuest: true,
        sessionVersion: true,
        recoveryCodeHash: true,
      },
    });

    if (
      !user ||
      user.isGuest ||
      !user.username ||
      user.sessionVersion !== session.sessionVersion
    ) {
      return null;
    }

    return {
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      avatarUrl: user.avatarUrl,
      upiId: user.upiId,
      hasRecoveryCode: user.recoveryCodeHash !== null,
    };
  }
);

export async function requireUser(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

export async function requireApiUser(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

/**
 * Verifies that the given user is an active member of the trip.
 * Throws FORBIDDEN if not a member, or NOT_FOUND if trip doesn't exist.
 */
export async function requireTripMember(tripId: string, userId: string) {
  const membership = await prisma.tripMember.findUnique({
    where: {
      tripId_userId: {
        tripId,
        userId,
      },
    },
    include: {
      trip: true,
    },
  });

  if (!membership || membership.status !== "ACTIVE") {
    throw new Error("FORBIDDEN");
  }

  return membership;
}
