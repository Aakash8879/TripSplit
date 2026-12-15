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
import { buildPairHisab } from "@/lib/pair-hisab";
import { formatMinorCurrency } from "@/lib/utils";

const OWES_WIDTH = 96;

/** What two people on a trip paid for each other, and what is left to pay. */
export function PairStatement({
  aId,
  bId,
  ...context
}: ReportContext & { aId: string; bId: string }) {
  const { data, clean, timeZone, now } = context;
  const { trip } = data;
  const hisab = buildPairHisab(data, aId, bId);
  const { planned, directMinor } = hisab;
  const money = (minor: number) => formatMinorCurrency(minor, trip.currency);
  const nameOf = printableNames(context);
  const a = nameOf(aId);
  const b = nameOf(bId);
  const tripName = clean(trip.name, "Trip");

  // Above zero when the first person pays the second, like directMinor
  const plannedMinor = planned
    ? planned.fromUserId === aId
      ? planned.amountMinor
      : -planned.amountMinor
    : 0;

  const sums: [string, number][] = [
    [`${a}'s share of what ${b} paid`, hisab.aOwesMinor],
    [`${b}'s share of what ${a} paid`, hisab.bOwesMinor],
  ];
  if (hisab.aPaidBackMinor > 0) {
    sums.push([`${a} has already paid ${b}`, hisab.aPaidBackMinor]);
  }
  if (hisab.bPaidBackMinor > 0) {
    sums.push([`${b} has already paid ${a}`, hisab.bPaidBackMinor]);
  }

  return (
    <PdfDocument
      title={`${a} and ${b}: ${tripName}`}
      footer={`${a} and ${b}, ${tripName}, exported ${formatDay(now, timeZone)}`}
    >
      <View style={styles.sign}>
        <Text style={{ fontSize: 11 }}>
          {a} and {b} on {tripName}, {tripDates(trip)}
        </Text>
        <Text style={[styles.signTitle, { marginTop: 6 }]}>
          {planned
            ? `${nameOf(planned.fromUserId)} pays ${nameOf(planned.toUserId)} ${money(planned.amountMinor)}`
            : "Nothing to pay each other"}
        </Text>
      </View>

      <Heading>Between the two</Heading>
      {sums.map(([label, minor]) => (
        <View key={label} style={styles.row} wrap={false}>
          <Text style={styles.grow}>{label}</Text>
          <Text>{money(minor)}</Text>
        </View>
      ))}
      <View
        style={[styles.row, styles.bold, { borderBottomWidth: 0 }]}
        wrap={false}
      >
        <Text style={styles.grow}>
          {directMinor === 0
            ? "Left between them"
            : directMinor > 0
              ? `Left between them: ${a} owes ${b}`
              : `Left between them: ${b} owes ${a}`}
        </Text>
        <Text>{money(Math.abs(directMinor))}</Text>
      </View>
      {plannedMinor !== directMinor && (
        <Text
          style={{
            marginTop: 4,
            padding: 9,
            borderRadius: 6,
            backgroundColor: colors.panel,
          }}
        >
          {planned
            ? "Pay the amount at the top. "
            : "They have nothing to pay each other. "}
          Put Hisab settles the whole trip in as few payments as possible, so
          what is left between these two is combined with what they owe, or are
          owed by, everyone else.
        </Text>
      )}

      <Heading>What they paid for each other</Heading>
      {hisab.items.length === 0 ? (
        <Text>Neither of them paid for the other on this trip.</Text>
      ) : (
        <View>
          <View style={styles.headRow} fixed>
            <Text style={{ width: 66 }}>Date</Text>
            <Text style={styles.grow}>Expense</Text>
            <Text style={[styles.right, { width: OWES_WIDTH }]}>
              {a} owes {b}
            </Text>
            <Text style={[styles.right, { width: OWES_WIDTH }]}>
              {b} owes {a}
            </Text>
          </View>
          {hisab.items.map(({ expense, aOwesMinor, bOwesMinor }) => (
            <View key={expense.id} style={styles.row} wrap={false}>
              <Text style={[styles.muted, { width: 66 }]}>
                {formatDay(expense.expenseDate, "UTC")}
              </Text>
              <View style={styles.grow}>
                <Text style={styles.bold}>{expenseTitle(expense, clean)}</Text>
                <Text style={[styles.muted, styles.small]}>
                  {money(expense.amountMinor)} paid by{" "}
                  {expense.payers.map((p) => nameOf(p.userId)).join(" and ")},{" "}
                  {expense.splits.length === 1
                    ? `for ${nameOf(expense.splits[0].userId)}`
                    : `split between ${expense.splits.length}`}
                </Text>
              </View>
              <Text style={[styles.right, { width: OWES_WIDTH }]}>
                {aOwesMinor > 0 ? money(aOwesMinor) : ""}
              </Text>
              <Text style={[styles.right, { width: OWES_WIDTH }]}>
                {bOwesMinor > 0 ? money(bOwesMinor) : ""}
              </Text>
            </View>
          ))}
          <View
            style={[styles.row, styles.bold, { borderBottomWidth: 0 }]}
            wrap={false}
          >
            <Text style={styles.grow}>Total</Text>
            <Text style={[styles.right, { width: OWES_WIDTH }]}>
              {money(hisab.aOwesMinor)}
            </Text>
            <Text style={[styles.right, { width: OWES_WIDTH }]}>
              {money(hisab.bOwesMinor)}
            </Text>
          </View>
        </View>
      )}

      {hisab.payments.length > 0 && (
        <>
          <Heading>Payments between them</Heading>
          {hisab.payments.map((p) => {
            const note = p.note ? clean(p.note) : "";
            return (
              <View key={p.id} style={styles.row} wrap={false}>
                <Text style={[styles.muted, { width: 66 }]}>
                  {formatDay(p.settledAt, timeZone)}
                </Text>
                <Text style={styles.grow}>
                  {nameOf(p.fromUserId)} paid {nameOf(p.toUserId)}
                  {note ? <Text style={styles.muted}> ({note})</Text> : null}
                </Text>
                <Text style={styles.bold}>{money(p.amountMinor)}</Text>
              </View>
            );
          })}
        </>
      )}
    </PdfDocument>
  );
}
