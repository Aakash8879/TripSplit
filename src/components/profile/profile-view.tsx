"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Download,
  KeyRound,
  LogOut,
  QrCode,
  Smartphone,
  UserPlus,
  X,
} from "lucide-react";
import { toast } from "sonner";
import Link from "next/link";
import { ShareAppLink } from "@/components/download/share-app-link";
import { RecoveryCodeDialog } from "@/components/auth/recovery-code-dialog";
import { UpiDialog } from "@/components/auth/upi-dialog";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ThemePicker } from "@/components/layout/theme-picker";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Signboard } from "@/components/ui/signboard";
import type { AuthenticatedUser } from "@/lib/auth";
import { haptic } from "@/lib/haptics";
import { loadPage } from "@/lib/load-page";
import { useAppVersion } from "@/lib/app-version";
import { CHECK_UPDATE_EVENT } from "@/components/layout/app-update";
import type { FriendSummary, FriendsOverview } from "@/lib/services/friends";

export function ProfileView({
  user,
  tripCount,
  joinedAt,
  initialFriends,
}: {
  user: AuthenticatedUser;
  tripCount: number;
  joinedAt: string | null;
  initialFriends: FriendsOverview;
}) {
  const [upiOpen, setUpiOpen] = React.useState(false);
  const [recoveryOpen, setRecoveryOpen] = React.useState(false);
  const [friends, setFriends] = React.useState(initialFriends.friends);
  const [suggestions, setSuggestions] = React.useState(
    initialFriends.suggestions,
  );
  const [loggingOut, setLoggingOut] = React.useState(false);

  const since = joinedAt
    ? new Intl.DateTimeFormat("en-IN", {
        month: "long",
        year: "numeric",
      }).format(new Date(joinedAt))
    : null;

  function saved(friend: FriendSummary) {
    setFriends((list) =>
      [...list.filter((f) => f.id !== friend.id), friend].sort((a, b) =>
        a.name.localeCompare(b.name),
      ),
    );
    setSuggestions((list) => list.filter((f) => f.id !== friend.id));
  }

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      loadPage("/login");
    } catch {
      toast.error("Could not sign out. Check your connection and try again.");
      setLoggingOut(false);
    }
  }

  return (
    <div className="space-y-7">
      <Signboard aria-label="Your profile">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
          <span className="rounded-full ring-4 ring-white/90">
            <Avatar name={user.name} avatarUrl={user.avatarUrl} size="lg" />
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="break-words text-3xl font-black leading-tight tracking-tight sm:text-4xl">
              {user.name}
            </h1>
            <p className="text-lg font-bold text-white/85">@{user.username}</p>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-4 border-t-2 border-white/30 pt-4 sm:grid-cols-3">
          <SignStat label="Trips" value={String(tripCount)} />
          <SignStat label="Saved friends" value={String(friends.length)} />
          {since && (
            <SignStat
              label="On the road since"
              value={since}
              className="col-span-2 sm:col-span-1"
            />
          )}
        </dl>
      </Signboard>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
        <FriendsCard
          friends={friends}
          suggestions={suggestions}
          onSaved={saved}
          onRemoved={(id) => setFriends((l) => l.filter((f) => f.id !== id))}
        />

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Your details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5">
              <NameForm initialName={user.name} />
              <div className="space-y-1.5">
                <p className="text-sm font-semibold">Username</p>
                <p className="flex h-11 items-center rounded-lg border border-border bg-muted/60 px-3 text-muted-foreground">
                  @{user.username}
                </p>
                <p className="text-xs text-muted-foreground">
                  Friends use this to find you. It can&apos;t be changed.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Payments and security</CardTitle>
            </CardHeader>
            <CardContent className="-mx-2 space-y-1 px-2 pb-2">
              <SettingRow
                icon={<QrCode className="h-5 w-5" aria-hidden="true" />}
                title="UPI ID"
                detail={
                  user.upiId ?? "Add it so friends can pay you in one tap"
                }
                onClick={() => setUpiOpen(true)}
              />
              <AppVersionRow />
              <SettingRow
                icon={<KeyRound className="h-5 w-5" aria-hidden="true" />}
                title="Recovery code"
                detail={
                  user.hasRecoveryCode
                    ? "Created. Make a new one if you lost it."
                    : "Not created yet. You need it if you forget your password."
                }
                onClick={() => setRecoveryOpen(true)}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Appearance</CardTitle>
              <p className="text-sm text-muted-foreground">
                Dark mode is easier on the eyes at night. Auto follows your
                device.
              </p>
            </CardHeader>
            <CardContent>
              <ThemePicker />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Bring your friends</CardTitle>
              <p className="text-sm text-muted-foreground">
                Send them the app link. It has the download and simple install
                steps.
              </p>
            </CardHeader>
            <CardContent className="flex flex-col gap-2 sm:flex-row">
              <ShareAppLink className="flex-1" />
              <Button asChild variant="outline" size="lg" className="flex-1">
                <Link href="/download">
                  <Download className="h-4 w-4 text-sign" aria-hidden="true" />
                  Download mobile app
                </Link>
              </Button>
            </CardContent>
          </Card>

          <Button
            variant="outline"
            size="lg"
            className="w-full text-negative"
            onClick={() => void handleLogout()}
            loading={loggingOut}
          >
            {!loggingOut && <LogOut className="h-5 w-5" aria-hidden="true" />}
            Sign out
          </Button>
        </div>
      </div>

      <UpiDialog
        open={upiOpen}
        onClose={() => setUpiOpen(false)}
        initialUpiId={user.upiId}
      />
      <RecoveryCodeDialog
        open={recoveryOpen}
        onClose={() => setRecoveryOpen(false)}
        username={user.username}
        hasRecoveryCode={user.hasRecoveryCode}
      />
    </div>
  );
}

function SignStat({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={className}>
      <dt className="text-sm font-semibold text-white/80">{label}</dt>
      <dd className="text-2xl font-extrabold tabular-nums">{value}</dd>
    </div>
  );
}

function SettingRow({
  icon,
  title,
  detail,
  onClick,
}: {
  icon: React.ReactNode;
  title: string;
  detail: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-14 w-full cursor-pointer items-center gap-3.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
    >
      <span className="text-sign">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{title}</span>
        <span className="block break-words text-sm text-muted-foreground">
          {detail}
        </span>
      </span>
      <ChevronRight
        className="h-4 w-4 shrink-0 text-muted-foreground"
        aria-hidden="true"
      />
    </button>
  );
}

function NameForm({ initialName }: { initialName: string }) {
  const router = useRouter();
  const [name, setName] = React.useState(initialName);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const unchanged = name.trim() === initialName;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "Could not save your name");
        haptic("error");
        return;
      }
      haptic("success");
      toast.success("Name saved");
      React.startTransition(() => router.refresh());
    } catch {
      setError("No connection. Check your internet and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-1.5">
      <Label htmlFor="profile-name">Your name</Label>
      <div className="flex gap-2">
        <Input
          id="profile-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          maxLength={60}
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? "profile-name-error" : undefined}
        />
        <Button
          type="submit"
          variant="outline"
          loading={busy}
          disabled={unchanged}
          className="h-11 shrink-0"
        >
          Save
        </Button>
      </div>
      <p
        id="profile-name-error"
        role="alert"
        className="text-xs text-negative empty:hidden"
      >
        {error}
      </p>
    </form>
  );
}

function FriendsCard({
  friends,
  suggestions,
  onSaved,
  onRemoved,
}: {
  friends: FriendSummary[];
  suggestions: FriendSummary[];
  onSaved: (friend: FriendSummary) => void;
  onRemoved: (id: string) => void;
}) {
  const [username, setUsername] = React.useState("");
  const [busy, setBusy] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  async function save(name: string) {
    setError(null);
    setBusy(name);
    try {
      const res = await fetch("/api/friends", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: name }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        friend?: FriendSummary;
      };
      if (!res.ok || !json.friend) {
        setError(json.error ?? "Could not save your friend");
        haptic("error");
        return false;
      }
      haptic("success");
      onSaved(json.friend);
      toast.success(`${json.friend.name} saved to your friends`);
      return true;
    } catch {
      setError("No connection. Check your internet and try again.");
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function remove(friend: FriendSummary) {
    setBusy(friend.id);
    try {
      const res = await fetch(`/api/friends/${friend.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error("Could not remove them. Try again.");
        return;
      }
      onRemoved(friend.id);
      toast.success(`${friend.name} removed from your friends`);
    } catch {
      toast.error("No connection. Check your internet and try again.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your friends</CardTitle>
        <p className="text-sm text-muted-foreground">
          Save friends once, then add them to any trip with one tap.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (await save(username)) setUsername("");
          }}
          className="space-y-1.5"
        >
          <Label htmlFor="friend-add">Add by username</Label>
          <div className="flex gap-2">
            <Input
              id="friend-add"
              placeholder="friend_username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoCapitalize="none"
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="done"
              required
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "friend-add-error" : undefined}
            />
            <Button
              type="submit"
              loading={busy === username && username !== ""}
              className="h-11 shrink-0"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Save
            </Button>
          </div>
          <p
            id="friend-add-error"
            role="alert"
            className="text-xs text-negative empty:hidden"
          >
            {error}
          </p>
        </form>

        {friends.length === 0 ? (
          <p className="rounded-xl bg-muted/60 px-4 py-5 text-center text-sm text-muted-foreground">
            No saved friends yet. Add one above
            {suggestions.length > 0 ? ", or save someone from your trips" : ""}.
          </p>
        ) : (
          <ul
            className="-mx-2 divide-y divide-border"
            aria-label="Saved friends"
          >
            {friends.map((f) => (
              <li key={f.id} className="flex items-center gap-3 px-2 py-2.5">
                <Avatar name={f.name} avatarUrl={f.avatarUrl} size="md" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{f.name}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    @{f.username}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${f.name} from your friends`}
                  title="Remove"
                  loading={busy === f.id}
                  onClick={() => void remove(f)}
                >
                  {busy !== f.id && <X className="h-4 w-4" />}
                </Button>
              </li>
            ))}
          </ul>
        )}

        {suggestions.length > 0 && (
          <div className="space-y-2 border-t border-border pt-4">
            <h3 className="text-sm font-bold text-muted-foreground">
              From your trips
            </h3>
            <ul className="-mx-2" aria-label="People from your trips">
              {suggestions.map((f) => (
                <li key={f.id} className="flex items-center gap-3 px-2 py-2">
                  <Avatar name={f.name} avatarUrl={f.avatarUrl} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{f.name}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      @{f.username}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    aria-label={`Save ${f.name} to your friends`}
                    loading={busy === f.username}
                    onClick={() => void save(f.username)}
                  >
                    Save
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Shows current app/web version and checks for updates (APK) or opens /download (browser). */
function AppVersionRow() {
  const router = useRouter();
  const version = useAppVersion();

  return (
    <SettingRow
      icon={<Smartphone className="h-5 w-5" aria-hidden="true" />}
      title={version.isNativeApp ? "App version & updates" : "App version"}
      detail={
        version.isNativeApp
          ? `${version.label} · Tap to check for updates`
          : `${version.label} · Tap to get mobile app`
      }
      onClick={() => {
        if (version.isNativeApp) {
          window.dispatchEvent(new Event(CHECK_UPDATE_EVENT));
        } else {
          router.push("/download");
        }
      }}
    />
  );
}
