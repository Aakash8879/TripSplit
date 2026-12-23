"use client";

import * as React from "react";
import { MessageCircle, MoveRight, QrCode, Smartphone } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { buildReminderText, whatsappShareUrl } from "@/lib/reminder";
import { buildUpiPayUrl } from "@/lib/upi";
import { formatMinorCurrency } from "@/lib/utils";

interface Person {
  id: string;
  name: string;
  avatarUrl: string | null;
  upiId?: string | null;
  isGuest?: boolean;
}

/**
 * "Rahul pays you ₹1,150", with the buttons to act on it:
 * - you owe someone with a UPI ID: Pay opens your UPI app with the amount filled in
 * - someone owes you: Remind opens WhatsApp with a ready-made message
 * - always: Mark paid records it
 */
export function TransferRow({
  from,
  to,
  currentUserId,
  amountMinor,
  currency,
  trip,
  detail,
  onSettle,
}: {
  from: Person;
  to: Person;
  currentUserId: string;
  amountMinor: number;
  currency: string;
  trip: { id: string; name: string };
  detail?: React.ReactNode;
  onSettle: () => void;
}) {
  const sentence =
    from.id === currentUserId
      ? `You pay ${to.name}`
      : `${from.name} pays ${to.id === currentUserId ? "you" : to.name}`;
  const upiUrl =
    from.id === currentUserId
      ? buildUpiPayUrl({
          upiId: to.upiId,
          payeeName: to.name,
          amountMinor,
          currency,
          note: `${trip.name} - Put Hisab`,
        })
      : null;
  const hasUpi = currency.toUpperCase() === "INR" && Boolean(to.upiId);
  const canRemind = to.id === currentUserId;

  function reminderText(origin: string | null) {
    return buildReminderText({
      debtorName: from.name,
      amountMinor,
      currency,
      tripName: trip.name,
      upiId: to.upiId,
      tripUrl: origin && !from.isGuest ? `${origin}/trips/${trip.id}` : null,
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3.5 first:pt-0 last:pb-0">
      <div className="flex items-center gap-1" aria-hidden="true">
        <Avatar name={from.name} avatarUrl={from.avatarUrl} size="sm" />
        <MoveRight className="h-4 w-4 text-muted-foreground" />
        <Avatar name={to.name} avatarUrl={to.avatarUrl} size="sm" />
      </div>
      <div className="min-w-36 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="font-semibold leading-snug">{sentence}</p>
          {hasUpi && (
            <Badge variant="outline" className="gap-1 text-xs">
              <QrCode className="h-3 w-3" aria-hidden="true" />
              UPI ready
            </Badge>
          )}
        </div>
        {detail && (
          <div className="truncate text-sm text-muted-foreground">{detail}</div>
        )}
      </div>
      <div className="ml-auto flex flex-wrap items-center justify-end gap-2.5 sm:gap-3">
        <span className="text-lg font-extrabold tabular-nums">
          {formatMinorCurrency(amountMinor, currency)}
        </span>

        {upiUrl && (
          <>
            {/* Phones: straight into GPay, PhonePe or Paytm. The mark-paid
                dialog opens behind it, ready for when you come back. */}
            <Button asChild size="sm" className="pointer-fine:hidden">
              <a
                href={upiUrl}
                onClick={onSettle}
                aria-label={`Pay ${to.name} ${formatMinorCurrency(amountMinor, currency)} in your UPI app`}
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                Pay
              </a>
            </Button>
            {/* Computers can't open UPI apps: show the QR code to scan instead */}
            <Button
              size="sm"
              onClick={onSettle}
              className="pointer-coarse:hidden"
              aria-label={`Pay with UPI QR or mark paid: ${sentence}`}
            >
              <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
              Pay / Settle
            </Button>
          </>
        )}

        {canRemind && (
          <Button asChild size="sm" variant="outline">
            <a
              href={whatsappShareUrl(reminderText(null))}
              target="_blank"
              rel="noopener noreferrer"
              // The trip link needs this site's address, known only in the browser
              onClick={(e) => {
                e.currentTarget.href = whatsappShareUrl(
                  reminderText(window.location.origin),
                );
              }}
              aria-label={`Remind ${from.name} on WhatsApp`}
            >
              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
              Remind
            </a>
          </Button>
        )}

        <Button
          size="sm"
          variant="outline"
          onClick={onSettle}
          className={upiUrl ? "pointer-fine:hidden" : undefined}
          aria-label={`Mark paid: ${sentence}`}
        >
          Mark paid
        </Button>
      </div>
    </div>
  );
}
