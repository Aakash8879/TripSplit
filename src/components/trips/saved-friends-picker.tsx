"use client";

import * as React from "react";
import Link from "next/link";
import { Check, Plus } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import type { FriendSummary } from "@/lib/services/friends";
import { cn } from "@/lib/utils";

type State =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; friends: FriendSummary[] };

/**
 * One-tap chips for your saved friends. In "toggle" mode (new trip form) a
 * chip selects or unselects; in "add" mode (a trip's People tab) it adds.
 */
export function SavedFriendsPicker({
  selectedUsernames,
  hiddenIds,
  busyUsername,
  mode,
  onPick,
}: {
  selectedUsernames?: ReadonlySet<string>;
  /** People already on the trip. */
  hiddenIds?: ReadonlySet<string>;
  busyUsername?: string | null;
  mode: "toggle" | "add";
  onPick: (friend: FriendSummary) => void;
}) {
  const [state, setState] = React.useState<State>({ status: "loading" });

  React.useEffect(() => {
    const controller = new AbortController();
    fetch("/api/friends", { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error())))
      .then((json: { friends: FriendSummary[] }) =>
        setState({ status: "ready", friends: json.friends }),
      )
      .catch(() => {
        if (!controller.signal.aborted) setState({ status: "error" });
      });
    return () => controller.abort();
  }, []);

  // Optional helper: if the list can't load, the username box still works
  if (state.status === "error") return null;

  const friends =
    state.status === "ready"
      ? state.friends.filter((f) => !hiddenIds?.has(f.id))
      : [];

  return (
    <div className="space-y-2">
      <p className="text-sm font-semibold" id="saved-friends-label">
        Your saved friends
      </p>
      {state.status === "loading" ? (
        <div className="flex gap-2" aria-busy="true" aria-label="Loading friends">
          {[1, 2, 3].map((i) => (
            <span
              key={i}
              className="h-10 w-28 animate-pulse rounded-full bg-skeleton"
            />
          ))}
        </div>
      ) : friends.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {state.friends.length === 0 ? (
            <>
              None yet.{" "}
              <Link
                href="/profile"
                className="font-bold text-sign underline underline-offset-4"
              >
                Save friends on your profile
              </Link>{" "}
              to add them here in one tap.
            </>
          ) : (
            "All your saved friends are already on this trip."
          )}
        </p>
      ) : (
        <ul
          aria-labelledby="saved-friends-label"
          className="flex flex-wrap gap-2"
        >
          {friends.map((f) => {
            const selected = selectedUsernames?.has(f.username) ?? false;
            const busy = busyUsername === f.username;
            return (
              <li key={f.id}>
                <button
                  type="button"
                  onClick={() => onPick(f)}
                  disabled={busy}
                  aria-pressed={mode === "toggle" ? selected : undefined}
                  aria-label={
                    mode === "add" ? `Add ${f.name} to this trip` : undefined
                  }
                  className={cn(
                    "flex h-10 max-w-full cursor-pointer items-center gap-2 rounded-full border py-1 pl-1 pr-3.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-60 pointer-coarse:h-11",
                    selected
                      ? "border-sign-surface bg-sign-surface text-sign-foreground"
                      : "border-border bg-card hover:bg-muted",
                  )}
                >
                  <Avatar name={f.name} avatarUrl={f.avatarUrl} size="xs" />
                  <span className="truncate">{f.name}</span>
                  {selected ? (
                    <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                  ) : (
                    <Plus
                      className={cn(
                        "h-4 w-4 shrink-0 text-muted-foreground",
                        busy && "animate-pulse",
                      )}
                      aria-hidden="true"
                    />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
