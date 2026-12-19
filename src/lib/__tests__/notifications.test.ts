import { beforeEach, describe, expect, it, vi } from "vitest";

const { userFindManyMock, notificationCreateManyMock, subscriptionFindManyMock } =
  vi.hoisted(() => ({
    userFindManyMock: vi.fn(),
    notificationCreateManyMock: vi.fn(),
    subscriptionFindManyMock: vi.fn(),
  }));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: { findMany: userFindManyMock },
    notification: { createMany: notificationCreateManyMock },
    pushSubscription: {
      findMany: subscriptionFindManyMock,
      deleteMany: vi.fn(),
    },
    tripMember: { findMany: vi.fn() },
  },
}));

import {
  dispatchNotifications,
  resolveNotificationRecipients,
} from "../services/notifications";

describe("notifications service", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("filters out actor, duplicates, and guest accounts", async () => {
    userFindManyMock.mockResolvedValue([{ id: "u2" }, { id: "u3" }]);

    const recipients = await resolveNotificationRecipients(
      ["u1", "u2", "u2", "u3", "guest_1"],
      "u1"
    );

    expect(userFindManyMock).toHaveBeenCalledWith({
      where: {
        id: { in: ["u2", "u3", "guest_1"] },
        isGuest: false,
      },
      select: { id: true },
    });
    expect(recipients).toEqual(["u2", "u3"]);
  });

  it("creates in-app notifications for resolved real recipients", async () => {
    userFindManyMock.mockResolvedValue([{ id: "u2" }]);
    notificationCreateManyMock.mockResolvedValue({ count: 1 });
    subscriptionFindManyMock.mockResolvedValue([]);

    await dispatchNotifications({
      actorId: "u1",
      tripId: "trip_1",
      recipientUserIds: ["u1", "u2"],
      type: "EXPENSE_ADDED",
      title: "New expense in Goa",
      body: 'Rahul added "Dinner" (₹1,200)',
      href: "/trips/trip_1",
    });

    expect(notificationCreateManyMock).toHaveBeenCalledWith({
      data: [
        {
          userId: "u2",
          actorId: "u1",
          tripId: "trip_1",
          type: "EXPENSE_ADDED",
          title: "New expense in Goa",
          body: 'Rahul added "Dinner" (₹1,200)',
          href: "/trips/trip_1",
        },
      ],
    });
  });

  it("skips DB insert when no recipients remain after excluding actor", async () => {
    const recipients = await resolveNotificationRecipients(["u1"], "u1");
    expect(recipients).toEqual([]);

    await dispatchNotifications({
      actorId: "u1",
      tripId: "trip_1",
      recipientUserIds: ["u1"],
      type: "EXPENSE_ADDED",
      title: "New expense",
      body: "Solo item",
    });

    expect(notificationCreateManyMock).not.toHaveBeenCalled();
  });
});
