import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, requireApiUser } from "@/lib/auth";
import { displayNameSchema, optionalUpiIdSchema } from "@/lib/validation";

// Send only what changes: the UPI dialog sends upiId, the profile page sends name
const updateProfileSchema = z
  .object({
    upiId: optionalUpiIdSchema.optional(),
    name: displayNameSchema.optional(),
  })
  .refine((d) => d.upiId !== undefined || d.name !== undefined, {
    message: "Nothing to update",
  });

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return NextResponse.json({ user });
}

export async function PATCH(request: Request) {
  try {
    const user = await requireApiUser();
    const body = await request.json().catch(() => null);
    const parsed = updateProfileSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Check the details and try again",
        },
        { status: 400 }
      );
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: parsed.data,
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        avatarUrl: true,
        upiId: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("PATCH /api/auth/me error:", error);
    return NextResponse.json(
      { error: "Failed to update profile" },
      { status: 500 }
    );
  }
}
