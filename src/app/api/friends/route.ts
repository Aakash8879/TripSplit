import { NextResponse } from "next/server";
import { z } from "zod";
import { requireApiUser } from "@/lib/auth";
import { usernameSchema } from "@/lib/validation";
import {
  addFriend,
  FriendError,
  getFriendsOverview,
} from "@/lib/services/friends";

const addFriendSchema = z.object({ username: usernameSchema });

function unauthorized(error: unknown) {
  return error instanceof Error && error.message === "UNAUTHORIZED";
}

/** Your saved friends, plus people from your trips you could save. */
export async function GET() {
  try {
    const user = await requireApiUser();
    return NextResponse.json(await getFriendsOverview(user.id));
  } catch (error) {
    if (unauthorized(error)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    console.error("GET /api/friends error:", error);
    return NextResponse.json(
      { error: "Could not load your friends" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const parsed = addFriendSchema.safeParse(
      await request.json().catch(() => null),
    );
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Enter a username" },
        { status: 400 },
      );
    }
    const friend = await addFriend(user.id, parsed.data.username);
    return NextResponse.json({ friend }, { status: 201 });
  } catch (error) {
    if (unauthorized(error)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof FriendError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    console.error("POST /api/friends error:", error);
    return NextResponse.json(
      { error: "Could not save your friend" },
      { status: 500 },
    );
  }
}
