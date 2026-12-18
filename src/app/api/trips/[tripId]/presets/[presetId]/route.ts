import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser, requireTripMember } from "@/lib/auth";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ tripId: string; presetId: string }> }
) {
  try {
    const user = await requireApiUser();
    const { tripId, presetId } = await context.params;
    await requireTripMember(tripId, user.id);

    const existing = await prisma.splitPreset.findFirst({
      where: { id: presetId, tripId },
    });

    if (!existing) {
      return NextResponse.json({ error: "Preset not found" }, { status: 404 });
    }

    await prisma.splitPreset.delete({ where: { id: presetId } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("DELETE /api/trips/[tripId]/presets/[presetId] error:", error);
    return NextResponse.json(
      { error: "Failed to delete preset" },
      { status: 500 }
    );
  }
}
