import * as React from "react";
import {
  Document,
  Page,
  Path,
  StyleSheet,
  Svg,
  Text,
  View,
} from "@react-pdf/renderer";
import { getCategoryMeta } from "@/lib/categories";
import { PDF_FONT_STACK, type CleanText } from "@/lib/pdf-fonts";
import type { TripWithLedger } from "@/lib/services/trip-ledger";

// The app's theme tokens (globals.css), which a PDF cannot read
export const colors = {
  ink: "#18201c",
  muted: "#556059",
  line: "#dbe0d8",
  panel: "#f1f3ef",
  sign: "#046a4a",
  road: "#222926",
  yellow: "#ffc629",
  positive: "#08704d",
  negative: "#bd3119",
};

export const styles = StyleSheet.create({
  page: {
    paddingTop: 36,
    paddingBottom: 58,
    paddingHorizontal: 36,
    fontFamily: PDF_FONT_STACK,
    fontSize: 10,
    color: colors.ink,
  },
  // Not on the page itself: a line height there makes the fixed footer vanish
  content: { fontSize: 10, lineHeight: 1.35 },
  sign: {
    backgroundColor: colors.sign,
    color: "#ffffff",
    borderRadius: 10,
    padding: 18,
  },
  signTitle: { fontSize: 25, fontWeight: 900, lineHeight: 1.15 },
  heading: {
    fontSize: 14,
    fontWeight: 700,
    lineHeight: 1.3,
    marginTop: 20,
    marginBottom: 6,
  },
  row: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 6,
    borderBottomWidth: 0.75,
    borderBottomColor: colors.line,
  },
  headRow: {
    flexDirection: "row",
    gap: 12,
    paddingBottom: 4,
    borderBottomWidth: 1.5,
    borderBottomColor: colors.road,
    color: colors.muted,
    fontSize: 9,
  },
  grow: { flex: 1 },
  right: { textAlign: "right" },
  bold: { fontWeight: 700 },
  muted: { color: colors.muted },
  small: { fontSize: 9 },
});

/** One document: header mark, content, and page numbers on every page. */
export function PdfDocument({
  title,
  footer,
  children,
}: {
  title: string;
  footer: string;
  children: React.ReactNode;
}) {
  return (
    <Document title={title} creator="Put Hisab" producer="Put Hisab">
      <Page size="A4" style={styles.page}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 7,
            marginBottom: 12,
          }}
        >
          <Svg viewBox="0 0 32 32" style={{ width: 22, height: 22 }}>
            <Path
              d="M7 0h18a7 7 0 0 1 7 7v18a7 7 0 0 1-7 7H7a7 7 0 0 1-7-7V7a7 7 0 0 1 7-7z"
              fill={colors.road}
            />
            <Path d="M8 27V13a8 8 0 0 1 16 0v14z" fill="#ffffff" />
            <Path d="M8 14v-1a8 8 0 0 1 16 0v1z" fill={colors.yellow} />
            <Path
              d="M12.5 17.5h7M12.5 20h7M12.5 17.5h2a2.4 2.4 0 0 1 0 4.9h-2l4.6 3.4"
              fill="none"
              stroke={colors.road}
              strokeWidth={1.6}
            />
          </Svg>
          <Text style={{ fontSize: 13, fontWeight: 700 }}>Put Hisab</Text>
        </View>
        <View style={styles.content}>{children}</View>
        <View
          fixed
          style={{
            position: "absolute",
            left: 36,
            right: 36,
            bottom: 24,
            flexDirection: "row",
            justifyContent: "space-between",
            gap: 12,
            fontSize: 8.5,
            color: colors.muted,
          }}
        >
          <Text style={styles.grow}>{footer}</Text>
          <Text
            style={{ width: 80, textAlign: "right" }}
            render={({ pageNumber, totalPages }) =>
              `Page ${pageNumber} of ${totalPages}`
            }
          />
        </View>
      </Page>
    </Document>
  );
}

/** Section title that never sits alone at the bottom of a page. */
export function Heading({ children }: { children: React.ReactNode }) {
  return (
    <Text style={styles.heading} minPresenceAhead={60}>
      {children}
    </Text>
  );
}

/** What both reports need to print a trip. */
export interface ReportContext {
  data: TripWithLedger;
  clean: CleanText;
  /** IANA zone of the person exporting, for moments such as payments */
  timeZone: string;
  now: Date;
}

/** Printable names, with the username added when two people share a name. */
export function printableNames({ data, clean }: ReportContext) {
  const { balances } = data.ledger;
  const base = new Map(
    balances.map((b) => [
      b.userId,
      clean(b.name, b.username ? `@${b.username}` : "Friend"),
    ]),
  );
  const uses = new Map<string, number>();
  for (const name of base.values()) uses.set(name, (uses.get(name) ?? 0) + 1);
  const usernames = new Map(balances.map((b) => [b.userId, b.username]));

  return (userId: string) => {
    const name = base.get(userId) ?? "Friend";
    const username = usernames.get(userId);
    return (uses.get(name) ?? 0) > 1 && username
      ? `${name} (@${username})`
      : name;
  };
}

export function expenseTitle(
  expense: TripWithLedger["expenses"][number],
  clean: CleanText,
) {
  return clean(expense.title, getCategoryMeta(expense.category).label);
}

export function formatDay(date: Date | string, timeZone: string) {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone,
  }).format(new Date(date));
}

export function tripDates({ startDate, endDate }: TripWithLedger["trip"]) {
  // Calendar days stored at midnight UTC
  const start = formatDay(startDate, "UTC");
  const end = formatDay(endDate, "UTC");
  return start === end ? start : `${start} – ${end}`;
}
