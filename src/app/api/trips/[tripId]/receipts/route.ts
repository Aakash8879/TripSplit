import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireApiUser, requireTripMember } from "@/lib/auth";
import {
  detectReceiptMimeType,
  MAX_RECEIPT_BYTES,
} from "@/lib/receipt-image";

export async function POST(
  request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const user = await requireApiUser();
    const { tripId } = await context.params;
    const membership = await requireTripMember(tripId, user.id);
    if (membership.trip.isArchived || membership.trip.isLocked) {
      return NextResponse.json(
        { error: "Unlock or reopen this trip before uploading receipts" },
        { status: 409 }
      );
    }

    const formData = await request.formData().catch(() => null);
    const file = formData?.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Select a receipt image to upload" },
        { status: 400 }
      );
    }

    if (file.size <= 0) {
      return NextResponse.json(
        { error: "Uploaded file is empty" },
        { status: 400 }
      );
    }

    if (file.size > MAX_RECEIPT_BYTES) {
      return NextResponse.json(
        { error: "Receipt image must be 2 MB or smaller" },
        { status: 413 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const bytes = new Uint8Array(arrayBuffer);
    const mimeType = detectReceiptMimeType(bytes);

    if (!mimeType) {
      return NextResponse.json(
        { error: "Only JPG, PNG, or WebP receipt images are supported" },
        { status: 400 }
      );
    }

    const receipt = await prisma.receiptImage.create({
      data: {
        tripId,
        uploadedById: user.id,
        mimeType,
        sizeBytes: bytes.byteLength,
        data: Buffer.from(bytes),
      },
      select: { id: true, mimeType: true, sizeBytes: true },
    });

    const url = `/api/trips/${tripId}/receipts/${receipt.id}`;
    return NextResponse.json({ receiptId: receipt.id, url }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof Error && error.message === "FORBIDDEN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    console.error("POST /api/trips/[tripId]/receipts error:", error);
    return NextResponse.json(
      { error: "Failed to upload receipt image" },
      { status: 500 }
    );
  }
}
