import { AuthenticatedShell } from "@/components/layout/authenticated-shell";
import { ProfileSkeleton } from "@/components/layout/page-skeletons";
import { ProfileView } from "@/components/profile/profile-view";
import type { AuthenticatedUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getFriendsOverview } from "@/lib/services/friends";

async function ProfileContent({ user }: { user: AuthenticatedUser }) {
  const [friends, tripCount, account] = await Promise.all([
    getFriendsOverview(user.id),
    prisma.tripMember.count({ where: { userId: user.id } }),
    prisma.user.findUnique({
      where: { id: user.id },
      select: { createdAt: true },
    }),
  ]);
  return (
    <ProfileView
      user={user}
      tripCount={tripCount}
      joinedAt={account?.createdAt.toISOString() ?? null}
      initialFriends={friends}
    />
  );
}

export default function ProfilePage() {
  return (
    <AuthenticatedShell fallback={<ProfileSkeleton />}>
      {(user) => <ProfileContent user={user} />}
    </AuthenticatedShell>
  );
}
