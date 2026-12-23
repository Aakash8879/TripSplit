import * as React from "react";
import { BrandMark, MilestoneIcon } from "@/components/brand/brand-mark";
import { AuthLayout } from "@/components/auth/auth-layout";

function SkeletonBox({ className }: { className: string }) {
  return (
    <div className={`rounded-lg bg-skeleton animate-pulse ${className}`} />
  );
}

export function ShellSkeletonFrame({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className="flex min-h-screen flex-col lg:flex-row"
      aria-busy="true"
      aria-label="Loading page"
    >
      <aside className="hidden bg-road text-road-foreground lg:fixed lg:inset-y-0 lg:flex lg:w-60 lg:flex-col">
        <div className="flex h-20 items-center px-6">
          <BrandMark />
        </div>
        <div className="relative flex-1 pl-6">
          <span className="lane-y absolute bottom-6 left-[2.15rem] top-5 w-[3px] text-white/30" />
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center bg-road px-4 text-road-foreground lg:hidden">
        <BrandMark />
      </header>

      <main className="min-w-0 flex-1 pb-28 lg:pb-12 lg:pl-60">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-10 lg:py-9">
          {children}
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 h-16 bg-road lg:hidden" />
    </div>
  );
}

function SignSkeleton() {
  return (
    <div className="rounded-2xl bg-sign-surface p-1.5">
      <div className="h-44 rounded-[0.7rem] border-2 border-white/90 p-5 sm:p-7">
        <div className="h-5 w-32 animate-pulse rounded-md bg-white/20" />
        <div className="mt-3 h-12 w-56 max-w-full animate-pulse rounded-lg bg-white/20" />
      </div>
    </div>
  );
}

function MilestoneSkeletons() {
  return (
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {[1, 2, 3].map((i) => (
        <div
          key={i}
          className="milestone-arch h-72 overflow-hidden rounded-b-xl border border-border bg-card"
        >
          <div className="h-20 bg-primary" />
          <div className="flex flex-col items-center gap-3 px-6 pt-6">
            <SkeletonBox className="h-7 w-40" />
            <SkeletonBox className="h-4 w-24" />
            <SkeletonBox className="mt-3 h-6 w-32" />
          </div>
        </div>
      ))}
    </div>
  );
}

function RowsSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="space-y-4 rounded-2xl border border-border bg-card p-5">
      <SkeletonBox className="h-6 w-40" />
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3">
          <SkeletonBox className="h-10 w-10" />
          <SkeletonBox className="h-5 flex-1" />
          <SkeletonBox className="h-5 w-20" />
        </div>
      ))}
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <ShellSkeletonFrame>
      <div className="space-y-9">
        <div className="space-y-5">
          <SkeletonBox className="h-10 w-44" />
          <SignSkeleton />
        </div>
        <div>
          <SkeletonBox className="mb-4 h-7 w-32" />
          <MilestoneSkeletons />
        </div>
      </div>
    </ShellSkeletonFrame>
  );
}

export function TripsSkeleton() {
  return (
    <ShellSkeletonFrame>
      <div className="space-y-6">
        <div className="flex justify-between">
          <SkeletonBox className="h-10 w-28" />
          <SkeletonBox className="h-12 w-32" />
        </div>
        <SkeletonBox className="h-11 w-56" />
        <MilestoneSkeletons />
      </div>
    </ShellSkeletonFrame>
  );
}

export function TripDetailSkeleton() {
  return (
    <ShellSkeletonFrame>
      <div className="space-y-7">
        <div className="space-y-2.5">
          <SkeletonBox className="h-10 w-60 max-w-full" />
          <SkeletonBox className="h-5 w-72 max-w-full" />
        </div>
        <SignSkeleton />
        <SkeletonBox className="h-11 w-full max-w-lg" />
        <div className="relative pl-11 sm:pl-16">
          <div className="absolute inset-y-0 left-0 flex w-7 justify-center rounded-full bg-road sm:w-9">
            <span className="lane-y my-4 w-[3px] text-white/80" />
          </div>
          <RowsSkeleton rows={4} />
        </div>
      </div>
    </ShellSkeletonFrame>
  );
}

export function BalancesSkeleton() {
  return (
    <ShellSkeletonFrame>
      <div className="space-y-7">
        <SkeletonBox className="h-10 w-40" />
        <div className="space-y-5 rounded-2xl border border-border bg-card p-5">
          <SkeletonBox className="h-10 w-full" />
          <SkeletonBox className="h-10 w-3/4" />
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <RowsSkeleton />
          <RowsSkeleton />
        </div>
      </div>
    </ShellSkeletonFrame>
  );
}

export function SettlementsSkeleton() {
  return (
    <ShellSkeletonFrame>
      <div className="space-y-7">
        <SkeletonBox className="h-10 w-40" />
        <RowsSkeleton />
        <RowsSkeleton />
      </div>
    </ShellSkeletonFrame>
  );
}

export function NewExpenseSkeleton() {
  return (
    <ShellSkeletonFrame>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="space-y-2">
          <SkeletonBox className="h-6 w-40" />
          <SkeletonBox className="h-4 w-64" />
        </div>
        <div className="rounded-xl border border-border bg-card p-6 space-y-4">
          <SkeletonBox className="h-10 w-full bg-muted" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SkeletonBox className="h-10 w-full bg-muted" />
            <SkeletonBox className="h-10 w-full bg-muted" />
          </div>
          <SkeletonBox className="h-24 w-full bg-muted" />
        </div>
        <div className="rounded-xl border border-border bg-card p-6 space-y-3">
          <SkeletonBox className="h-5 w-36" />
          <SkeletonBox className="h-28 w-full bg-muted" />
        </div>
      </div>
    </ShellSkeletonFrame>
  );
}

export function InviteSkeleton() {
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-end bg-sky"
      aria-busy="true"
      aria-label="Loading invitation"
    >
      <div className="milestone-arch mx-4 w-[calc(100%-2rem)] max-w-md overflow-hidden bg-card">
        <div className="h-20 bg-primary" />
        <div className="flex flex-col items-center gap-4 px-7 pb-12 pt-8">
          <SkeletonBox className="h-11 w-56" />
          <SkeletonBox className="h-6 w-32" />
          <SkeletonBox className="mt-4 h-12 w-full" />
        </div>
      </div>
      <div className="h-28 w-full bg-road" />
    </div>
  );
}

export function AuthSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <AuthLayout
        title={<SkeletonBox className="h-8 w-44" />}
        description={<SkeletonBox className="h-5 w-56" />}
      >
        <div className="space-y-5">
          <SkeletonBox className="h-[4.5rem] w-full bg-muted" />
          <SkeletonBox className="h-[4.5rem] w-full bg-muted" />
          <SkeletonBox className="h-11 w-full" />
        </div>
      </AuthLayout>
    </div>
  );
}

export function RootLoader() {
  return (
    <div
      className="flex min-h-screen flex-col justify-center"
      aria-busy="true"
      aria-label="Loading Put Hisab"
    >
      <MilestoneIcon className="mx-auto h-14 animate-pulse" />
      <div className="flex h-9 items-center bg-road">
        <div className="lane-x h-1 w-full text-white/80" />
      </div>
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <ShellSkeletonFrame>
      <div className="space-y-7">
        <SignSkeleton />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <RowsSkeleton />
          <RowsSkeleton />
        </div>
      </div>
    </ShellSkeletonFrame>
  );
}
