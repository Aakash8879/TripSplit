import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireApiUser, verifyPassword } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { generateRecoveryCode, hashRecoveryCode } from "@/lib/recovery-code";

const bodySchema = z.object({ password: z.string().min(1) });

/** Creates a new recovery code for the signed-in user, replacing any old one. */
export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const rate = checkRateLimit(`recovery-code:${user.id}`, 5, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: "Too many attempts. Please try again shortly." },
        {
          status: 429,
          headers: { "Retry-After": String(rate.retryAfterSeconds) },
        }
      );
    }
    const parsed = bodySchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Enter your password" },
        { status: 400 }
      );
    }

    const { passwordHash } = await prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { passwordHash: true },
    });
    if (
      !passwordHash ||
      !(await verifyPassword(parsed.data.password, passwordHash))
    ) {
      return NextResponse.json(
        { error: "Incorrect password" },
        { status: 400 }
      );
    }

    const recoveryCode = generateRecoveryCode();
    await prisma.user.update({
      where: { id: user.id },
      data: { recoveryCodeHash: hashRecoveryCode(recoveryCode) },
    });
    return NextResponse.json({ recoveryCode });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("Recovery code error:", error);
    return NextResponse.json(
      { error: "Unable to create a recovery code" },
      { status: 500 }
    );
  }
}
