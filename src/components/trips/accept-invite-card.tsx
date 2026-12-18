"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Milestone } from "@/components/trips/milestone";
import { formatDateRange } from "@/lib/utils";

export function AcceptInviteCard({
  token,
  tripName,
  destination,
  startDate,
  endDate,
  invitedBy,
  claimGuestName,
}: {
  token: string;
  tripName: string;
  destination: string;
  startDate: string;
  endDate: string;
  invitedBy: string;
  claimGuestName?: string | null;
}) {
  const router = useRouter();
  const [joining, setJoining] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  async function handleJoin() {
    setError(null);
    setJoining(true);
    try {
      const res = await fetch(`/api/invitations/${token}`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Unable to join trip");
        return;
      }
      router.push(`/trips/${data.tripId}`);
      router.refresh();
    } catch {
      setError("Network error while joining trip");
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-end bg-[#cfe6e6]">
      <p className="mb-8 mt-10 px-5 text-center text-2xl font-extrabold tracking-tight">
        {invitedBy} wants you on this trip
      </p>
      <Milestone
        cap={formatDateRange(startDate, endDate)}
        className="mx-4 w-[calc(100%-2rem)] max-w-md rounded-b-none border-0"
      >
        <div className="px-7 pb-12 pt-8">
          <h1 className="break-words text-4xl font-black leading-tight tracking-tight">
            {tripName}
          </h1>
          <p className="mt-1.5 text-lg text-muted-foreground">{destination}</p>
          {claimGuestName && (
            <p className="mt-4 rounded-xl border border-border bg-muted/60 px-3.5 py-2.5 text-sm font-medium">
              All expenses, splits, and payments already logged under{" "}
              <span className="font-bold">{claimGuestName}</span> will move to
              your account.
            </p>
          )}
          {error && (
            <p
              role="alert"
              className="mt-5 rounded-lg border border-negative/25 bg-negative/8 px-3 py-2 text-sm font-medium text-negative"
            >
              {error}
            </p>
          )}
          <Button
            className="mt-8 w-full"
            size="lg"
            onClick={handleJoin}
            loading={joining}
          >
            {claimGuestName
              ? `Join & claim ${claimGuestName}'s hisab`
              : "Join trip"}
          </Button>
        </div>
      </Milestone>
      <div aria-hidden="true" className="flex h-28 w-full items-center bg-road">
        <div className="lane-x h-1.5 w-full text-white/85" />
      </div>
    </div>
  );
}
