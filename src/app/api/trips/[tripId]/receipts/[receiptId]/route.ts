import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser, requireTripMember } from "@/lib/auth";

export async function GET(
  _request: Request,
  context: { params: Promise<{ tripId: string; receiptId: string }> }
) {
  try {
    const user = await requireApiUser();
    const { tripId, receiptId } = await context.params;
    await requireTripMember(tripId, user.id);

    const receipt = await prisma.receiptImage.findFirst({
      where: { id: receiptId, tripId },
      select: { mimeType: true, data: true },
    });

    if (!receipt) {
      return NextResponse.json({ error: "Receipt not found" }, { status: 404 });
    }

    return new NextResponse(Uint8Array.from(receipt.data), {
      status: 200,
      headers: {
        "Content-Type": receipt.mimeType,
        "Cache-Control": "private, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("GET /api/trips/[tripId]/receipts/[receiptId] error:", error);
    return NextResponse.json(
      { error: "Failed to load receipt image" },
      { status: 500 }
    );
  }
}
