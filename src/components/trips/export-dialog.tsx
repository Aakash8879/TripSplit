"use client";

import * as React from "react";
import { FileDown } from "lucide-react";
import { usePdfDownload } from "@/components/trips/use-pdf-download";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Select } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { MemberBalance } from "@/lib/finance/engine";

/** Downloads the trip as a PDF, or just what is between two of its people. */
export function ExportDialog({
  tripId,
  people,
  currentUserId,
  open,
  onClose,
}: {
  tripId: string;
  people: MemberBalance[];
  currentUserId: string;
  open: boolean;
  onClose: () => void;
}) {
  const id = React.useId();
  const { pending, download } = usePdfDownload();
  const [first, setFirst] = React.useState(currentUserId);
  const [chosenSecond, setSecond] = React.useState<string | null>(null);
  const second =
    chosenSecond ?? people.find((p) => p.userId !== first)?.userId;

  const options = people.map((p) => (
    <option key={p.userId} value={p.userId}>
      {p.name}
      {p.userId === currentUserId
        ? " (you)"
        : p.username
          ? ` (@${p.username})`
          : ""}
    </option>
  ));

  return (
    <Dialog open={open} onClose={onClose} title="Export PDF">
      <div className="space-y-6">
        <section className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1 basis-56">
            <h3 className="font-bold">Whole trip</h3>
            <p className="text-sm text-muted-foreground">
              Every expense and payment, all balances, and who pays whom.
            </p>
          </div>
          <Button
            loading={pending === "trip"}
            disabled={pending !== null}
            onClick={() => download("trip", tripId)}
          >
            {pending !== "trip" && (
              <FileDown className="h-4 w-4" aria-hidden="true" />
            )}
            Download trip
          </Button>
        </section>

        {second && (
          <form
            className="space-y-4 border-t border-border pt-6"
            onSubmit={(e) => {
              e.preventDefault();
              download("pair", tripId, { a: first, b: second });
            }}
          >
            <div>
              <h3 className="font-bold">Between two people</h3>
              <p className="text-sm text-muted-foreground">
                What they paid for each other, and what is left to pay.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor={`${id}-first`}>First person</Label>
                <Select
                  id={`${id}-first`}
                  value={first}
                  onChange={(e) => {
                    // Picking the other person swaps the two
                    setSecond(e.target.value === second ? first : second);
                    setFirst(e.target.value);
                  }}
                >
                  {options}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor={`${id}-second`}>Second person</Label>
                <Select
                  id={`${id}-second`}
                  value={second}
                  onChange={(e) => {
                    if (e.target.value === first) setFirst(second);
                    setSecond(e.target.value);
                  }}
                >
                  {options}
                </Select>
              </div>
            </div>
            <div className="flex justify-end">
              <Button
                type="submit"
                loading={pending === "pair"}
                disabled={pending !== null}
              >
                {pending !== "pair" && (
                  <FileDown className="h-4 w-4" aria-hidden="true" />
                )}
                Download for two
              </Button>
            </div>
          </form>
        )}
      </div>
    </Dialog>
  );
}
