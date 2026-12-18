import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, setSessionCookie, userWhere } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { generateRecoveryCode, hashRecoveryCode } from "@/lib/recovery-code";
import { firstFieldErrors, resetPasswordSchema } from "@/lib/validation";

export async function POST(request: Request) {
  try {
    const rate = checkRateLimit(`reset:${getClientIp(request)}`, 10, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many attempts. Please try again shortly." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }
    const parsed = resetPasswordSchema.safeParse(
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

    const { username, recoveryCode, password } = parsed.data;
    const currentHash = hashRecoveryCode(recoveryCode);

    const user = await prisma.user.findUnique({
      where: userWhere(username),
      select: { id: true, isGuest: true, recoveryCodeHash: true },
    });

    const newCode = generateRecoveryCode();
    // Matching the old hash in the update makes each code single-use, even if
    // two requests arrive together. Bumping sessionVersion signs out all devices.
    const updated =
      user && !user.isGuest && user.recoveryCodeHash === currentHash
        ? await prisma.user.updateManyAndReturn({
            where: { id: user.id, recoveryCodeHash: currentHash },
            data: {
              passwordHash: await hashPassword(password),
              recoveryCodeHash: hashRecoveryCode(newCode),
              sessionVersion: { increment: 1 },
            },
            select: { id: true, sessionVersion: true },
          })
        : [];

    if (updated.length === 0) {
      return NextResponse.json(
        { error: "That username and recovery code don't match" },
        { status: 400 }
      );
    }

    await setSessionCookie({
      userId: updated[0].id,
      sessionVersion: updated[0].sessionVersion,
    });
    return NextResponse.json({ recoveryCode: newCode });
  } catch (error) {
    console.error("Reset password error:", error);
    return NextResponse.json(
      { error: "Unable to reset password" },
      { status: 500 }
    );
  }
}
