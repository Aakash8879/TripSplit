import * as React from "react";
import { AuthLayout } from "@/components/auth/auth-layout";

function SkeletonBox({ className }: { className: string }) {
  return <div className={`rounded-lg bg-slate-200/70 animate-pulse ${className}`} />;
}

export function ShellSkeletonFrame({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className="min-h-screen bg-slate-50 flex flex-col lg:flex-row"
      aria-busy="true"
      aria-label="Loading page"
    >
      {/* Desktop Sidebar Skeleton */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200/90 bg-white">
        <div className="flex h-16 items-center gap-2.5 px-5 border-b border-slate-100">
          <SkeletonBox className="h-8 w-8 rounded-lg" />
          <div className="space-y-1.5">
            <SkeletonBox className="h-3.5 w-20" />
            <SkeletonBox className="h-2.5 w-16" />
          </div>
        </div>
        <div className="flex-1 space-y-2 px-3 py-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <SkeletonBox key={i} className="h-9 w-full bg-slate-100" />
          ))}
        </div>
        <div className="border-t border-slate-100 p-3">
          <div className="flex items-center gap-2.5 px-2 py-2">
            <SkeletonBox className="h-8 w-8 rounded-full" />
            <div className="space-y-1.5 flex-1">
              <SkeletonBox className="h-3 w-24" />
              <SkeletonBox className="h-2.5 w-32" />
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Top Header Skeleton */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200/90 bg-white px-4 lg:hidden">
        <div className="flex items-center gap-2">
          <SkeletonBox className="h-7 w-7 rounded-lg" />
          <SkeletonBox className="h-4 w-20" />
        </div>
        <SkeletonBox className="h-7 w-7 rounded-full" />
      </header>

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-20 lg:pb-10">
        <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>

      {/* Mobile Bottom Nav Skeleton */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white lg:hidden">
        <div className="grid grid-cols-5 h-16 items-center px-3 gap-2">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <SkeletonBox className="h-5 w-5 rounded-md" />
              <SkeletonBox className="h-2 w-10" />
            </div>
          ))}
        </div>
      </nav>
    </div>
  );
}

export function DashboardSkeleton() {
  return (
    <ShellSkeletonFrame>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <SkeletonBox className="h-6 w-48" />
            <SkeletonBox className="h-4 w-72" />
          </div>
          <div className="flex gap-2.5">
            <SkeletonBox className="h-9.5 w-28" />
            <SkeletonBox className="h-9.5 w-40" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <SkeletonBox className="h-3.5 w-24" />
              <SkeletonBox className="h-7 w-28" />
              <SkeletonBox className="h-3 w-20" />
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <div className="h-72 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
              <SkeletonBox className="h-5 w-44" />
              <SkeletonBox className="h-52 w-full bg-slate-100" />
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <SkeletonBox className="h-5 w-32" />
              {[1, 2, 3].map((i) => (
                <SkeletonBox key={i} className="h-16 w-full bg-slate-100" />
              ))}
            </div>
          </div>
          <div className="space-y-6">
            <div className="h-64 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <SkeletonBox className="h-5 w-36" />
              {[1, 2, 3].map((i) => (
                <SkeletonBox key={i} className="h-14 w-full bg-slate-100" />
              ))}
            </div>
            <div className="h-64 rounded-xl border border-slate-200 bg-white p-5 space-y-3">
              <SkeletonBox className="h-5 w-36" />
              {[1, 2, 3].map((i) => (
                <SkeletonBox key={i} className="h-12 w-full bg-slate-100" />
              ))}
            </div>
          </div>
        </div>
      </div>
    </ShellSkeletonFrame>
  );
}

export function TripsSkeleton() {
  return (
    <ShellSkeletonFrame>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <SkeletonBox className="h-6 w-32" />
            <SkeletonBox className="h-4 w-72" />
          </div>
          <SkeletonBox className="h-9.5 w-28" />
        </div>
        <SkeletonBox className="h-10 w-52" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-52 rounded-xl border border-slate-200 bg-white p-5 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex justify-between">
                  <SkeletonBox className="h-5 w-44" />
                  <SkeletonBox className="h-5 w-20 rounded-full" />
                </div>
                <SkeletonBox className="h-3.5 w-56" />
                <SkeletonBox className="h-2 w-full rounded-full bg-slate-100" />
              </div>
              <div className="flex justify-between items-center pt-3 border-t border-slate-100">
                <SkeletonBox className="h-6 w-28" />
                <SkeletonBox className="h-8 w-20" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </ShellSkeletonFrame>
  );
}

export function TripDetailSkeleton() {
  return (
    <ShellSkeletonFrame>
      <div className="space-y-6">
        <SkeletonBox className="h-4 w-28" />
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-5">
          <div className="flex flex-wrap justify-between gap-4">
            <div className="space-y-2">
              <SkeletonBox className="h-7 w-56" />
              <SkeletonBox className="h-4 w-64" />
            </div>
            <SkeletonBox className="h-9.5 w-32" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
            {[1, 2, 3].map((i) => (
              <SkeletonBox key={i} className="h-20 w-full bg-slate-100" />
            ))}
          </div>
        </div>
        <SkeletonBox className="h-10 w-full max-w-lg" />
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <SkeletonBox key={i} className="h-16 w-full bg-slate-100" />
          ))}
        </div>
      </div>
    </ShellSkeletonFrame>
  );
}

export function BalancesSkeleton() {
  return (
    <ShellSkeletonFrame>
      <div className="space-y-6">
        <div className="space-y-2">
          <SkeletonBox className="h-6 w-32" />
          <SkeletonBox className="h-4 w-64" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 rounded-xl border border-slate-200 bg-white p-5 space-y-2.5"
            >
              <SkeletonBox className="h-3.5 w-32" />
              <SkeletonBox className="h-7 w-28" />
              <SkeletonBox className="h-3 w-24" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[1, 2].map((col) => (
            <div
              key={col}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <SkeletonBox className="h-5 w-40" />
              {[1, 2, 3].map((i) => (
                <SkeletonBox key={i} className="h-14 w-full bg-slate-100" />
              ))}
            </div>
          ))}
        </div>
      </div>
    </ShellSkeletonFrame>
  );
}

export function SettlementsSkeleton() {
  return (
    <ShellSkeletonFrame>
      <div className="space-y-6">
        <div className="space-y-2">
          <SkeletonBox className="h-6 w-36" />
          <SkeletonBox className="h-4 w-72" />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <SkeletonBox className="h-5 w-48" />
          {[1, 2, 3].map((i) => (
            <SkeletonBox key={i} className="h-16 w-full bg-slate-100" />
          ))}
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
          <SkeletonBox className="h-5 w-44" />
          {[1, 2, 3].map((i) => (
            <SkeletonBox key={i} className="h-14 w-full bg-slate-100" />
          ))}
        </div>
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
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <SkeletonBox className="h-10 w-full bg-slate-100" />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SkeletonBox className="h-10 w-full bg-slate-100" />
            <SkeletonBox className="h-10 w-full bg-slate-100" />
          </div>
          <SkeletonBox className="h-24 w-full bg-slate-100" />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-3">
          <SkeletonBox className="h-5 w-36" />
          <SkeletonBox className="h-28 w-full bg-slate-100" />
        </div>
      </div>
    </ShellSkeletonFrame>
  );
}

export function InviteSkeleton() {
  return (
    <div
      className="min-h-screen flex items-center justify-center bg-slate-50 px-4"
      aria-busy="true"
      aria-label="Loading invitation"
    >
      <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 space-y-5">
        <SkeletonBox className="mx-auto h-12 w-12 rounded-xl" />
        <div className="space-y-2 flex flex-col items-center">
          <SkeletonBox className="h-3 w-28" />
          <SkeletonBox className="h-6 w-48" />
          <SkeletonBox className="h-3.5 w-64" />
        </div>
        <SkeletonBox className="h-16 w-full bg-slate-100 rounded-xl" />
        <SkeletonBox className="h-11 w-full rounded-xl" />
      </div>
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
          <SkeletonBox className="h-[4.5rem] w-full bg-slate-100" />
          <SkeletonBox className="h-[4.5rem] w-full bg-slate-100" />
          <SkeletonBox className="h-11 w-full" />
        </div>
      </AuthLayout>
    </div>
  );
}

export function RootLoader() {
  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center gap-3 bg-slate-50"
      aria-busy="true"
      aria-label="Loading Put Hisab"
    >
      <div className="h-8 w-8 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
      <p className="text-xs font-medium text-slate-500">Loading Put Hisab...</p>
    </div>
  );
}
