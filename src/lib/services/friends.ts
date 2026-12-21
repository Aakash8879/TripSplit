import { prisma } from "@/lib/prisma";

export interface FriendSummary {
  id: string;
  name: string;
  username: string;
  avatarUrl: string | null;
}

export interface FriendsOverview {
  friends: FriendSummary[];
  /** People you've shared a trip with but haven't saved yet. */
  suggestions: FriendSummary[];
}

export class FriendError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 404,
  ) {
    super(message);
  }
}

const FRIEND_SELECT = {
  id: true,
  name: true,
  username: true,
  avatarUrl: true,
} as const;

const MAX_SUGGESTIONS = 12;

function toSummary(user: {
  id: string;
  name: string;
  username: string | null;
  avatarUrl: string | null;
}): FriendSummary | null {
  return user.username
    ? {
        id: user.id,
        name: user.name,
        username: user.username,
        avatarUrl: user.avatarUrl,
      }
    : null;
}

export async function getFriendsOverview(
  userId: string,
): Promise<FriendsOverview> {
  const saved = await prisma.friend.findMany({
    where: { ownerId: userId, friend: { isGuest: false } },
    select: { friend: { select: FRIEND_SELECT } },
  });
  const friends = saved
    .map((f) => toSummary(f.friend))
    .filter((f): f is FriendSummary => f !== null)
    .sort((a, b) => a.name.localeCompare(b.name));

  const suggested = await prisma.user.findMany({
    where: {
      id: { notIn: [userId, ...friends.map((f) => f.id)] },
      isGuest: false,
      username: { not: null },
      tripMemberships: {
        some: { trip: { members: { some: { userId } } } },
      },
    },
    select: FRIEND_SELECT,
    orderBy: { name: "asc" },
    take: MAX_SUGGESTIONS,
  });

  return {
    friends,
    suggestions: suggested
      .map(toSummary)
      .filter((f): f is FriendSummary => f !== null),
  };
}

/** Saves someone by username. Saving the same person twice is harmless. */
export async function addFriend(
  userId: string,
  username: string,
): Promise<FriendSummary> {
  const found = await prisma.user.findUnique({
    where: { username },
    select: { ...FRIEND_SELECT, isGuest: true },
  });
  const friend = found && !found.isGuest ? toSummary(found) : null;
  if (!friend) {
    throw new FriendError("No account has that username.", 404);
  }
  if (friend.id === userId) {
    throw new FriendError("That's your own username.", 400);
  }
  await prisma.friend.upsert({
    where: { ownerId_friendId: { ownerId: userId, friendId: friend.id } },
    create: { ownerId: userId, friendId: friend.id },
    update: {},
  });
  return friend;
}

export async function removeFriend(
  userId: string,
  friendId: string,
): Promise<void> {
  await prisma.friend.deleteMany({ where: { ownerId: userId, friendId } });
}
