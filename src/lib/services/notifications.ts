import { sendNotification, setVapidDetails } from "web-push";
import { prisma } from "@/lib/prisma";
import { formatMinorCurrency } from "@/lib/utils";

export interface DispatchNotificationInput {
  actorId?: string | null;
  tripId?: string | null;
  recipientUserIds: string[];
  type:
    | "EXPENSE_ADDED"
    | "EXPENSE_UPDATED"
    | "EXPENSE_FLAGGED"
    | "PAYMENT_PENDING"
    | "PAYMENT_RECORDED"
    | "PAYMENT_CONFIRMED"
    | "PAYMENT_REVERSED"
    | "TRIP_MEMBER_ADDED"
    | "TRIP_INVITE_JOINED";
  title: string;
  body: string;
  href?: string;
}

let vapidInitialized = false;

export function getVapidPublicKey(): string | null {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!pub || !priv) return null;
  return pub;
}

function ensureWebPushConfigured(): boolean {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const priv = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!pub || !priv) return false;

  if (!vapidInitialized) {
    const subject =
      process.env.VAPID_SUBJECT?.trim() || "mailto:notifications@puthisab.app";
    setVapidDetails(subject, pub, priv);
    vapidInitialized = true;
  }
  return true;
}

export function formatNotificationAmount(
  amountMinor: number,
  currency: string
): string {
  return formatMinorCurrency(amountMinor, currency);
}

/**
 * Filter candidate user IDs down to unique, registered (non-guest) recipients
 * excluding the actor who triggered the event.
 */
export async function resolveNotificationRecipients(
  candidateUserIds: string[],
  actorId?: string | null
): Promise<string[]> {
  const uniqueIds = Array.from(new Set(candidateUserIds)).filter(
    (id) => Boolean(id) && id !== actorId
  );
  if (uniqueIds.length === 0) return [];

  const realUsers = await prisma.user.findMany({
    where: {
      id: { in: uniqueIds },
      isGuest: false,
    },
    select: { id: true },
  });

  return realUsers.map((u) => u.id);
}

/**
 * Persist in-app notifications for trip recipients and deliver Web Push alerts
 * to any registered browser/PWA push subscriptions. Best-effort so primary
 * mutations never fail if push delivery errors.
 */
export async function dispatchNotifications(
  input: DispatchNotificationInput
): Promise<void> {
  try {
    const recipientIds = await resolveNotificationRecipients(
      input.recipientUserIds,
      input.actorId
    );
    if (recipientIds.length === 0) return;

    const href = input.href || "/dashboard";

    await prisma.notification.createMany({
      data: recipientIds.map((userId) => ({
        userId,
        actorId: input.actorId ?? null,
        tripId: input.tripId ?? null,
        type: input.type,
        title: input.title,
        body: input.body,
        href,
      })),
    });

    if (!ensureWebPushConfigured()) return;

    const subscriptions = await prisma.pushSubscription.findMany({
      where: { userId: { in: recipientIds } },
    });
    if (subscriptions.length === 0) return;

    const payload = JSON.stringify({
      title: input.title,
      body: input.body,
      url: href,
      tag: `${input.type}:${input.tripId ?? "general"}`,
    });

    const staleIds: string[] = [];
    await Promise.all(
      subscriptions.map(async (sub) => {
        try {
          await sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            payload
          );
        } catch (err: unknown) {
          const statusCode =
            typeof err === "object" && err !== null && "statusCode" in err
              ? Number((err as { statusCode?: number }).statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(sub.id);
          }
        }
      })
    );

    if (staleIds.length > 0) {
      await prisma.pushSubscription
        .deleteMany({ where: { id: { in: staleIds } } })
        .catch(() => null);
    }
  } catch (error) {
    console.error("dispatchNotifications error:", error);
  }
}

export async function getActiveTripMemberIds(tripId: string): Promise<string[]> {
  const members = await prisma.tripMember.findMany({
    where: { tripId, status: "ACTIVE" },
    select: { userId: true },
  });
  return members.map((m) => m.userId);
}
