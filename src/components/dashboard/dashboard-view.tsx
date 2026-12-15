"use client";

import * as React from "react";
import Link from "next/link";
import {
  MapPin,
  Plus,
  ArrowRight,
  Wallet,
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
  Receipt,
  CheckCircle2,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
} from "recharts";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar } from "@/components/ui/avatar";
import { EmptyState } from "@/components/ui/empty-state";
import {
  SettleDialog,
  type SettleDialogTarget,
} from "@/components/settlements/settle-dialog";
import { getCategoryMeta } from "@/lib/categories";
import {
  cn,
  formatDateRange,
  formatMinorCurrency,
  formatShortDate,
} from "@/lib/utils";
import type { UserDashboardSummary } from "@/lib/services/trip-ledger";

const CHART_COLORS = [
  "#4f46e5",
  "#6366f1",
  "#818cf8",
  "#10b981",
  "#f59e0b",
  "#ec4899",
];

export function DashboardView({
  userName,
  summary,
}: {
  userName: string;
  summary: UserDashboardSummary;
}) {
  const [settleTarget, setSettleTarget] =
    React.useState<SettleDialogTarget | null>(null);

  const primaryCurrency = summary.trips[0]?.currency ?? "INR";

  const categoryChartData = summary.categoryBreakdown.map((c) => ({
    name: getCategoryMeta(c.category).label,
    amount: Math.round(c.amountMinor / 100),
  }));

  return (
    <div className="space-y-6">
      {/* Welcome Heading */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Welcome back, {userName.split(" ")[0]}
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Here is your group trip spending and balance overview.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link href="/trips">
            <Button variant="outline">
              <MapPin className="h-4 w-4" />
              My Trips
            </Button>
          </Link>
          <Link href="/expenses/new">
            <Button>
              <Plus className="h-4 w-4" />
              Quick Add Expense
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
        >
          <Card>
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">Total Trips</p>
                <MapPin className="h-4 w-4 text-indigo-500" />
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {summary.totalTrips}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {summary.activeTripsCount} active
              </p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0.04 }}
        >
          <Card>
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">
                  Total Expenses
                </p>
                <TrendingUp className="h-4 w-4 text-slate-400" />
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
                {formatMinorCurrency(
                  summary.totalExpensesAcrossTripsMinor,
                  primaryCurrency
                )}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Across all your trips
              </p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0.08 }}
        >
          <Card>
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">
                  Amount I Owe
                </p>
                <ArrowUpRight className="h-4 w-4 text-rose-500" />
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-rose-600 tabular-nums">
                {formatMinorCurrency(summary.amountIOweMinor, primaryCurrency)}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Pending to pay friends
              </p>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2, delay: 0.12 }}
        >
          <Card>
            <CardContent className="pt-5">
              <div className="flex items-center justify-between">
                <p className="text-xs font-medium text-slate-500">
                  Others Owe Me
                </p>
                <ArrowDownLeft className="h-4 w-4 text-emerald-500" />
              </div>
              <p className="mt-2 text-2xl font-semibold tracking-tight text-emerald-600 tabular-nums">
                {formatMinorCurrency(summary.amountOwedToMeMinor, primaryCurrency)}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                Pending to receive
              </p>
            </CardContent>
          </Card>
        </motion.div>
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns */}
        <div className="lg:col-span-2 space-y-6">
          {/* Category Analytics */}
          {categoryChartData.length > 0 && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle>Spending by Category</CardTitle>
                <span className="text-xs text-slate-400">{primaryCurrency}</span>
              </CardHeader>
              <CardContent>
                <div className="h-52 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={categoryChartData}
                      margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                    >
                      <XAxis
                        dataKey="name"
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 11, fill: "#64748b" }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "#f1f5f9" }}
                        contentStyle={{
                          borderRadius: "10px",
                          border: "1px solid #e2e8f0",
                          fontSize: "12px",
                        }}
                      />
                      <Bar dataKey="amount" maxBarSize={56} radius={[6, 6, 0, 0]}>
                        {categoryChartData.map((_, idx) => (
                          <Cell
                            key={idx}
                            fill={CHART_COLORS[idx % CHART_COLORS.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recent Trips */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent Trips</CardTitle>
              <Link
                href="/trips"
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                View all
              </Link>
            </CardHeader>
            <CardContent>
              {summary.trips.length === 0 ? (
                <EmptyState
                  icon={MapPin}
                  title="No trips yet"
                  description="Create your first trip to start tracking shared expenses with friends."
                  action={
                    <Link href="/trips">
                      <Button size="sm">Create Trip</Button>
                    </Link>
                  }
                />
              ) : (
                <div className="space-y-2.5">
                  {summary.trips.slice(0, 4).map((trip) => (
                    <Link
                      key={trip.id}
                      href={`/trips/${trip.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/50 px-4 py-3 hover:border-slate-200 hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {trip.name}
                        </p>
                        <p className="text-xs text-slate-500">
                          {trip.destination} ·{" "}
                          {formatDateRange(trip.startDate, trip.endDate)}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <Badge
                          variant={
                            trip.myNetBalanceMinor > 0
                              ? "positive"
                              : trip.myNetBalanceMinor < 0
                                ? "negative"
                                : "default"
                          }
                          className="tabular-nums"
                        >
                          {trip.myNetBalanceMinor === 0
                            ? "Settled"
                            : formatMinorCurrency(
                                trip.myNetBalanceMinor,
                                trip.currency,
                                { showSign: true }
                              )}
                        </Badge>
                        <ArrowRight className="h-4 w-4 text-slate-400" />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Recent Expenses */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Recent Expenses</CardTitle>
              <Link
                href="/expenses/new"
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                Add expense
              </Link>
            </CardHeader>
            <CardContent>
              {summary.recentExpenses.length === 0 ? (
                <EmptyState
                  icon={Receipt}
                  title="No expenses recorded"
                  description="Expenses added across your trips will show up here."
                />
              ) : (
                <div className="space-y-2.5">
                  {summary.recentExpenses.slice(0, 5).map((exp) => {
                    const cat = getCategoryMeta(exp.category);
                    const CatIcon = cat.icon;
                    return (
                      <Link
                        key={exp.id}
                        href={`/trips/${exp.tripId}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 px-3.5 py-2.5 hover:bg-slate-50 transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={cn(
                              "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg",
                              cat.color
                            )}
                          >
                            <CatIcon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {exp.title}
                            </p>
                            <p className="truncate text-xs text-slate-500">
                              {exp.tripName} · Paid by{" "}
                              {exp.paidByNames.join(", ")} ·{" "}
                              {formatShortDate(exp.expenseDate)}
                            </p>
                          </div>
                        </div>
                        <span className="text-sm font-semibold text-slate-900 tabular-nums shrink-0">
                          {formatMinorCurrency(exp.amountMinor, exp.currency)}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right Column: Outstanding Settlements */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Outstanding Settlements</CardTitle>
              <Link
                href="/settlements"
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700"
              >
                All
              </Link>
            </CardHeader>
            <CardContent>
              {summary.outstandingTransfers.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <CheckCircle2 className="h-8 w-8 text-emerald-500" />
                  <p className="mt-2 text-sm font-medium text-slate-900">
                    All settled up
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    No pending transfers across your trips.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {summary.outstandingTransfers.slice(0, 6).map((item, idx) => (
                    <div
                      key={`${item.tripId}-${idx}`}
                      className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 space-y-2.5"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-medium truncate">
                          {item.tripName}
                        </span>
                        <span className="font-semibold text-indigo-700 tabular-nums">
                          {formatMinorCurrency(
                            item.transfer.amountMinor,
                            item.currency
                          )}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0 text-xs">
                          <Avatar
                            name={item.fromUser.name}
                            avatarUrl={item.fromUser.avatarUrl}
                            size="xs"
                          />
                          <span className="truncate font-medium text-slate-800">
                            {item.fromUser.name}
                          </span>
                          <ArrowRight className="h-3 w-3 text-slate-400 shrink-0" />
                          <span className="truncate font-medium text-slate-800">
                            {item.toUser.name}
                          </span>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setSettleTarget({
                              tripId: item.tripId,
                              tripName: item.tripName,
                              currency: item.currency,
                              fromUser: item.fromUser,
                              toUser: item.toUser,
                              suggestedAmountMinor: item.transfer.amountMinor,
                            })
                          }
                        >
                          <Wallet className="h-3 w-3" />
                          Pay
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <SettleDialog
        target={settleTarget}
        onClose={() => setSettleTarget(null)}
      />
    </div>
  );
}
