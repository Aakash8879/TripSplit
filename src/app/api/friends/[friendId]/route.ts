import { NextResponse } from "next/server";
import { requireApiUser } from "@/lib/auth";
import { removeFriend } from "@/lib/services/friends";

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ friendId: string }> },
) {
  try {
    const user = await requireApiUser();
    const { friendId } = await context.params;
    await removeFriend(user.id, friendId);
    return new NextResponse(null, { status: 204 });
  } catch (error) {
    if (error instanceof Error && error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("DELETE /api/friends/[friendId] error:", error);
    return NextResponse.json(
      { error: "Could not remove your friend" },
      { status: 500 },
    );
  }
}
