import * as React from "react";
import { Suspense } from "react";
import { requireUser, type AuthenticatedUser } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";

async function AuthenticatedContent({
  children,
}: {
  children: (user: AuthenticatedUser) => React.ReactNode;
}) {
  const user = await requireUser();
  return <AppShell user={user}>{children(user)}</AppShell>;
}

export function ShellSkeleton() {
  return (
    <div className="min-h-screen bg-slate-50 flex">
      <div className="hidden lg:block w-64 border-r border-slate-200 bg-white p-5">
        <div className="h-8 w-32 rounded-lg bg-slate-100 animate-pulse" />
        <div className="mt-8 space-y-3">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-9 rounded-lg bg-slate-100 animate-pulse" />
          ))}
        </div>
      </div>
      <div className="flex-1 p-6 lg:p-8 max-w-6xl mx-auto space-y-6">
        <div className="h-8 w-48 rounded-lg bg-slate-200/70 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-slate-200 bg-white animate-pulse"
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export function AuthenticatedShell({
  children,
}: {
  children: (user: AuthenticatedUser) => React.ReactNode;
}) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AuthenticatedContent>{children}</AuthenticatedContent>
    </Suspense>
  );
}
