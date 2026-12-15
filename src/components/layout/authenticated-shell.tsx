import * as React from "react";
import { Suspense } from "react";
import { requireUser, type AuthenticatedUser } from "@/lib/auth";
import { AppShell } from "@/components/layout/app-shell";
import { DashboardSkeleton } from "@/components/layout/page-skeletons";

async function AuthenticatedContent({
  children,
}: {
  children: (user: AuthenticatedUser) => React.ReactNode;
}) {
  const user = await requireUser();
  return <AppShell user={user}>{children(user)}</AppShell>;
}

export function ShellSkeleton() {
  return <DashboardSkeleton />;
}

export function AuthenticatedShell({
  children,
  fallback,
}: {
  children: (user: AuthenticatedUser) => React.ReactNode;
  fallback?: React.ReactNode;
}) {
  return (
    <Suspense fallback={fallback ?? <ShellSkeleton />}>
      <AuthenticatedContent>{children}</AuthenticatedContent>
    </Suspense>
  );
}
