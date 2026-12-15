import { NextResponse, type NextRequest } from "next/server";
import { renderToBuffer } from "@react-pdf/renderer";
import { PairStatement } from "@/components/pdf/pair-statement";
import { TripReport } from "@/components/pdf/trip-report";
import { requireApiUser } from "@/lib/auth";
import { loadPdfText } from "@/lib/pdf-fonts";
import { getTripWithLedger } from "@/lib/services/trip-ledger";

/**
 * PDF of the whole trip, or with `?a=<userId>&b=<userId>` of what happened
 * between two of its people. `tz` sets the time zone for payment dates.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ tripId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { tripId } = await context.params;
    const data = await getTripWithLedger(tripId, user.id);
    if (!data) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }

    const { searchParams } = request.nextUrl;
    const person = (id: string | null) =>
      data.ledger.balances.find((m) => m.userId === id);
    const a = person(searchParams.get("a"));
    const b = person(searchParams.get("b"));
    const isPair = searchParams.has("a") || searchParams.has("b");
    if (isPair && (!a || !b || a === b)) {
      return NextResponse.json(
        { error: "Choose two different people from this trip" },
        { status: 400 },
      );
    }

    const report = {
      data,
      clean: await loadPdfText(),
      timeZone: safeTimeZone(searchParams.get("tz")),
      now: new Date(),
    };
    // Called as functions: renderToBuffer needs the <Document> itself
    const pdf = await renderToBuffer(
      a && b
        ? PairStatement({ ...report, aId: a.userId, bId: b.userId })
        : TripReport(report),
    );

    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": attachment(
          a && b
            ? `${data.trip.name} - ${a.name} and ${b.name}`
            : `${data.trip.name} - hisab`,
        ),
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("GET /api/trips/[tripId]/pdf error:", error);
    return NextResponse.json(
      { error: "Could not create the PDF" },
      { status: 500 },
    );
  }
}

function safeTimeZone(timeZone: string | null): string {
  try {
    if (timeZone) {
      new Intl.DateTimeFormat("en", { timeZone });
      return timeZone;
    }
  } catch {
    // An unknown zone falls through to the default
  }
  return "Asia/Kolkata";
}

/** Plain file name for old clients, the real one (any script) for the rest. */
function attachment(name: string): string {
  const safe = name
    .replace(/[\\/:*?"<>|\p{Cc}\p{Cs}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const encoded = encodeURIComponent(`${safe}.pdf`).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `attachment; filename="hisab.pdf"; filename*=UTF-8''${encoded}`;
}
