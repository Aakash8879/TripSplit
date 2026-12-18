import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword, setSessionCookie, userWhere } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { firstFieldErrors, loginSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    const rate = checkRateLimit(`login:${ip}`, 15, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again shortly." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }
    const parsed = loginSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Enter your username and password",
          fieldErrors: firstFieldErrors(parsed.error),
        },
        { status: 400 }
      );
    }

    const { username, password } = parsed.data;

    const user = await prisma.user.findUnique({
      where: userWhere(username),
      select: {
        id: true,
        name: true,
        username: true,
        avatarUrl: true,
        passwordHash: true,
        isGuest: true,
        sessionVersion: true,
      },
    });

    if (
      !user ||
      user.isGuest ||
      !user.passwordHash ||
      !(await verifyPassword(password, user.passwordHash))
    ) {
      return NextResponse.json(
        { error: "Incorrect username or password" },
        { status: 401 }
      );
    }

    await setSessionCookie({
      userId: user.id,
      sessionVersion: user.sessionVersion,
    });

    return NextResponse.json({
      user: {
        id: user.id,
        name: user.name,
        username: user.username,
        avatarUrl: user.avatarUrl,
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    return NextResponse.json(
      { error: "Unable to sign in" },
      { status: 500 }
    );
  }
}
