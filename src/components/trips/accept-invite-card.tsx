"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Compass, MapPin, Calendar, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { formatDateRange } from "@/lib/utils";

export function AcceptInviteCard({
  token,
  tripName,
  destination,
  startDate,
  endDate,
  invitedBy,
}: {
  token: string;
  tripName: string;
  destination: string;
  startDate: string;
  endDate: string;
  invitedBy: string;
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
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4">
      <Card className="w-full max-w-md">
        <CardContent className="pt-6 text-center space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-xs">
            <Compass className="h-6 w-6" />
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-indigo-600">
              Trip Invitation
            </p>
            <h1 className="mt-1 text-xl font-semibold text-slate-900">
              {tripName}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              {invitedBy} invited you to join this trip on Put Hisab
            </p>
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-xs text-slate-600 space-y-1.5">
            <div className="flex items-center justify-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              <span>{destination}</span>
            </div>
            <div className="flex items-center justify-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              <span>{formatDateRange(startDate, endDate)}</span>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <Button
            className="w-full"
            size="lg"
            onClick={handleJoin}
            disabled={joining}
          >
            {joining ? "Joining trip..." : "Join Trip"}
            {!joining && <ArrowRight className="h-4 w-4" />}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
