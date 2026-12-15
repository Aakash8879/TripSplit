import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { generateRecoveryCode, hashRecoveryCode } from "@/lib/recovery-code";
import { firstFieldErrors, registerSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`register:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many registration attempts. Please try again shortly." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }
    const parsed = registerSchema.safeParse(
      await request.json().catch(() => null)
    );
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Please fix the highlighted fields",
          fieldErrors: firstFieldErrors(parsed.error),
        },
        { status: 400 }
      );
    }

    const { name, username, password } = parsed.data;
    const recoveryCode = generateRecoveryCode();

    const user = await prisma.user.create({
      data: {
        name,
        username,
        passwordHash: await hashPassword(password),
        recoveryCodeHash: hashRecoveryCode(recoveryCode),
      },
      select: { id: true, name: true, username: true, sessionVersion: true },
    });

    await setSessionCookie({
      userId: user.id,
      sessionVersion: user.sessionVersion,
    });

    // The plain recovery code is only ever returned here; we store its hash.
    return NextResponse.json(
      {
        user: { id: user.id, name: user.name, username: user.username },
        recoveryCode,
      },
      { status: 201 }
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const message = "That username is already taken";
      return NextResponse.json(
        { error: message, fieldErrors: { username: message } },
        { status: 409 }
      );
    }
    console.error("Register error:", error);
    return NextResponse.json(
      { error: "Unable to create account" },
      { status: 500 }
    );
  }
}
