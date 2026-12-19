import { Text, View } from "@react-pdf/renderer";
import {
  colors,
  expenseTitle,
  formatDay,
  Heading,
  PdfDocument,
  printableNames,
  styles,
  tripDates,
  type ReportContext,
} from "@/components/pdf/pdf-kit";
import { getCategoryMeta } from "@/lib/categories";
import { formatFxRate } from "@/lib/fx";
import { oldestFirst } from "@/lib/pair-hisab";
import { groupByTripDay } from "@/lib/trip-days";
import { formatMinorCurrency } from "@/lib/utils";

/** The whole trip on paper: balances, who pays whom, every expense and payment. */
export function TripReport(context: ReportContext) {
  const { data, clean, timeZone, now } = context;
  const { trip, ledger, expenses, settlements } = data;
  const money = (minor: number) => formatMinorCurrency(minor, trip.currency);
  const nameOf = printableNames(context);
  const tripName = clean(trip.name, "Trip");
  const description = trip.description ? clean(trip.description) : "";
  const days = groupByTripDay(
    oldestFirst(expenses),
    trip.startDate,
    trip.endDate,
  );
  // The service returns newest first
  const payments = settlements
    .filter((s) => s.status === "COMPLETED")
    .reverse();

  const categoryTotals = new Map<string, number>();
  for (const e of expenses) {
    categoryTotals.set(
      e.category,
      (categoryTotals.get(e.category) ?? 0) + e.amountMinor,
    );
  }
  const categories = [...categoryTotals].sort((a, b) => b[1] - a[1]);

  function expenseRow(e: (typeof expenses)[number]) {
    const note = e.description ? clean(e.description) : "";
    const flagNote = e.isFlagged
      ? `Flagged: ${clean(e.flagReason ?? "Needs review")}`
      : "";
    const fxNote =
      e.originalCurrency && e.originalAmountMinor
        ? `${formatMinorCurrency(e.originalAmountMinor, e.originalCurrency)}${
            e.fxRateMicros ? ` @ ${formatFxRate(e.fxRateMicros)}` : ""
          }`
        : "";
    const itemsNote =
      e.items.length > 0
        ? `Items: ${e.items.map((it) => clean(it.name)).join(", ")}`
        : "";
    const payers = e.payers
      .map((p) =>
        e.payers.length > 1
          ? `${nameOf(p.userId)} (${money(p.amountPaidMinor)})`
          : nameOf(p.userId),
      )
      .join(" and ");
    return (
      <View
        key={e.id}
        style={[styles.row, { paddingHorizontal: 8 }]}
        wrap={false}
      >
        <View style={styles.grow}>
          <Text style={styles.bold}>
            {expenseTitle(e, clean)}
            {e.isFlagged ? " [FLAGGED]" : ""}
          </Text>
          <Text style={[styles.muted, styles.small]}>
            {payers} paid. {describeSplit(e, nameOf, money)}
          </Text>
          {itemsNote ? (
            <Text style={[styles.muted, styles.small]}>{itemsNote}</Text>
          ) : null}
          {flagNote ? (
            <Text style={[styles.small, { color: colors.negative }]}>
              {flagNote}
            </Text>
          ) : null}
          {note ? <Text style={styles.small}>{note}</Text> : null}
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={styles.bold}>{money(e.amountMinor)}</Text>
          {fxNote ? (
            <Text style={[styles.muted, styles.small]}>{fxNote}</Text>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <PdfDocument
      title={`${tripName}: hisab`}
      footer={`${tripName}, exported ${formatDay(now, timeZone)}`}
    >
      <View style={[styles.sign, { flexDirection: "row", gap: 20 }]}>
        <View style={styles.grow}>
          <Text style={styles.signTitle}>{tripName}</Text>
          <Text style={{ marginTop: 5, fontSize: 11 }}>
            {[clean(trip.destination), tripDates(trip)]
              .filter(Boolean)
              .join(", ")}
          </Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ fontSize: 11 }}>Trip total</Text>
          <Text style={styles.signTitle}>
            {money(ledger.totalExpenditureMinor)}
          </Text>
          {trip.budgetMinor ? (
            <Text style={{ marginTop: 2 }}>
              Budget {money(trip.budgetMinor)}
            </Text>
          ) : null}
        </View>
      </View>
      {description ? (
        <Text style={{ marginTop: 10 }}>{description}</Text>
      ) : null}

      <Heading>To settle up</Heading>
      {ledger.suggestedTransfers.length === 0 ? (
        <Text>Nobody owes anybody on this trip.</Text>
      ) : (
        ledger.suggestedTransfers.map((t) => (
          <View
            key={`${t.fromUserId}-${t.toUserId}`}
            style={styles.row}
            wrap={false}
          >
            <Text style={styles.grow}>
              <Text style={styles.bold}>{nameOf(t.fromUserId)}</Text> pays{" "}
              <Text style={styles.bold}>{nameOf(t.toUserId)}</Text>
            </Text>
            <Text style={styles.bold}>{money(t.amountMinor)}</Text>
          </View>
        ))
      )}

      <Heading>People</Heading>
      <View style={styles.headRow}>
        <Text style={styles.grow}>Name</Text>
        <Text style={[styles.right, { width: 78 }]}>Spent</Text>
        <Text style={[styles.right, { width: 78 }]}>Share</Text>
        <Text style={[styles.right, { width: 92 }]}>Payments</Text>
        <Text style={[styles.right, { width: 104 }]}>Balance</Text>
      </View>
      {ledger.balances.map((b) => (
        <View key={b.userId} style={styles.row} wrap={false}>
          <Text style={[styles.grow, styles.bold]}>
            {nameOf(b.userId)}
            {b.status === "INACTIVE" ? " (left)" : ""}
          </Text>
          <Text style={[styles.right, { width: 78 }]}>
            {money(b.totalPaidMinor)}
          </Text>
          <Text style={[styles.right, { width: 78 }]}>
            {money(b.totalShareMinor)}
          </Text>
          <View style={{ width: 92 }}>
            {b.settlementsPaidMinor > 0 && (
              <Text style={styles.right}>
                paid {money(b.settlementsPaidMinor)}
              </Text>
            )}
            {b.settlementsReceivedMinor > 0 && (
              <Text style={styles.right}>
                got {money(b.settlementsReceivedMinor)}
              </Text>
            )}
          </View>
          <Text
            style={[
              styles.right,
              styles.bold,
              {
                width: 104,
                color:
                  b.netBalanceMinor > 0
                    ? colors.positive
                    : b.netBalanceMinor < 0
                      ? colors.negative
                      : colors.muted,
              },
            ]}
          >
            {b.netBalanceMinor > 0
              ? `gets ${money(b.netBalanceMinor)}`
              : b.netBalanceMinor < 0
                ? `owes ${money(-b.netBalanceMinor)}`
                : "settled"}
          </Text>
        </View>
      ))}

      {categories.length > 0 && (
        <View wrap={false}>
          <Heading>Where the money went</Heading>
          {categories.map(([category, amountMinor]) => {
            const meta = getCategoryMeta(category);
            const share = amountMinor / ledger.totalExpenditureMinor;
            return (
              <View
                key={category}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingVertical: 3,
                }}
              >
                <Text style={{ width: 70 }}>{meta.label}</Text>
                <View style={styles.grow}>
                  <View
                    style={{
                      height: 8,
                      minWidth: 3,
                      borderRadius: 2,
                      width: `${share * 100}%`,
                      backgroundColor: meta.color,
                    }}
                  />
                </View>
                <Text style={[styles.right, { width: 90 }]}>
                  {money(amountMinor)}
                </Text>
              </View>
            );
          })}
        </View>
      )}

      <Heading>Expenses</Heading>
      {days.length === 0 && <Text>No expenses have been added yet.</Text>}
      {days.map((day) => {
        const [firstRow, ...otherRows] = day.expenses.map(expenseRow);
        return (
          <View key={day.key} style={{ marginBottom: 12 }}>
            {/* Together, so a day's title never ends a page on its own */}
            <View wrap={false}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  backgroundColor: colors.panel,
                  paddingVertical: 5,
                  paddingHorizontal: 8,
                }}
              >
                <Text>
                  <Text style={styles.bold}>{day.label}</Text>
                  {"  "}
                  <Text style={styles.muted}>{day.dateLabel}</Text>
                </Text>
                <Text style={styles.bold}>{money(day.totalMinor)}</Text>
              </View>
              {firstRow}
            </View>
            {otherRows}
          </View>
        );
      })}

      {payments.length > 0 && (
        <>
          <Heading>Payments so far</Heading>
          {payments.map((s) => {
            const note = s.note ? clean(s.note) : "";
            return (
              <View key={s.id} style={styles.row} wrap={false}>
                <Text style={[styles.muted, { width: 66 }]}>
                  {formatDay(s.settledAt, timeZone)}
                </Text>
                <Text style={styles.grow}>
                  {s.kind === "ADVANCE"
                    ? `${nameOf(s.fromUserId)} sent advance to ${nameOf(s.toUserId)}`
                    : `${nameOf(s.fromUserId)} paid ${nameOf(s.toUserId)}`}
                  {note ? <Text style={styles.muted}> ({note})</Text> : null}
                </Text>
                <Text style={styles.bold}>{money(s.amountMinor)}</Text>
              </View>
            );
          })}
        </>
      )}
    </PdfDocument>
  );
}

function describeSplit(
  { splits, splitMethod }: ReportContext["data"]["expenses"][number],
  nameOf: (userId: string) => string,
  money: (minor: number) => string,
): string {
  if (splits.length === 1) return `For ${nameOf(splits[0].userId)}.`;
  if (splitMethod === "EQUAL") {
    return `Split equally: ${splits.map((s) => nameOf(s.userId)).join(", ")}.`;
  }
  if (splitMethod === "SHARES") {
    return `Split by shares: ${splits
      .map(
        (s) =>
          `${nameOf(s.userId)}${s.shareWeightUnits ? ` (${s.shareWeightUnits / 100}x)` : ""} ${money(s.amountOwedMinor)}`,
      )
      .join(", ")}.`;
  }
  return `Split: ${splits
    .map((s) => `${nameOf(s.userId)} ${money(s.amountOwedMinor)}`)
    .join(", ")}.`;
}
