"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  BookmarkPlus,
  Camera,
  Check,
  Flag,
  Link2,
  Minus,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { haptic } from "@/lib/haptics";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { CategoryIcon } from "@/components/ui/category-icon";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { EXPENSE_CATEGORIES } from "@/lib/categories";
import { guessCategory } from "@/lib/category-guess";
import { rememberLastTrip } from "@/lib/last-trip";
import {
  computeFxRateMicros,
  convertMinorWithFxRate,
  formatFxRate,
  FX_SCALE,
  SUPPORTED_CURRENCIES,
} from "@/lib/fx";
import { enqueueOfflineExpense } from "@/lib/offline-queue";
import { cn, formatMinorCurrency, majorToMinor } from "@/lib/utils";
import {
  calculateItemizedSplits,
  calculateSplits,
  type SplitMethodType,
} from "@/lib/finance/engine";

export interface ExpenseFormMember {
  userId: string;
  name: string;
  avatarUrl: string | null;
  isGuest?: boolean;
}

export interface SplitPresetOption {
  id: string;
  name: string;
  members: Array<{ userId: string; weight: number }>;
}

export interface ExpenseFormTripOption {
  id: string;
  name: string;
  currency: string;
  members: ExpenseFormMember[];
  presets?: SplitPresetOption[];
}

export interface InitialExpenseData {
  id: string;
  tripId: string;
  title: string;
  description: string | null;
  amountMinor: number;
  currency: string;
  category: string;
  splitMethod: SplitMethodType;
  expenseDate: string;
  receiptUrl: string | null;
  originalAmountMinor?: number | null;
  originalCurrency?: string | null;
  fxRateMicros?: number | null;
  taxMinor?: number;
  discountMinor?: number;
  isFlagged?: boolean;
  flagReason?: string | null;
  payers: { userId: string; amountPaidMinor: number }[];
  splits: {
    userId: string;
    amountOwedMinor: number;
    percentageBps: number | null;
    shareWeightUnits?: number | null;
  }[];
  items?: Array<{
    id?: string;
    name: string;
    amountMinor: number;
    assignees: Array<{ userId: string }>;
  }>;
}

interface BillItemDraft {
  key: string;
  name: string;
  amountStr: string;
  userIds: string[];
}

interface ExpenseFormProps {
  trips: ExpenseFormTripOption[];
  currentUserId: string;
  defaultTripId?: string;
  initialExpense?: InitialExpenseData;
  onSuccess?: (tripId: string) => void;
  onCancel?: () => void;
}

function makeItemKey(): string {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

function parseOptionalMinor(raw: string): number {
  if (!raw.trim()) return 0;
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return NaN;
  return majorToMinor(raw);
}

async function compressReceiptImage(file: File): Promise<File> {
  if (file.size <= 300_000 || typeof document === "undefined") {
    return file;
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error("Image load failed"));
      image.src = objectUrl;
    });
    const maxEdge = 1400;
    const scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(img, 0, 0, width, height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82),
    );
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], "receipt.jpg", { type: "image/jpeg" });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Next.js keeps visited pages alive while hidden, so without a new key the next
 * expense would open with the last one's values and its idempotency key, and the
 * server would discard it as a duplicate.
 */
export function ExpenseForm(props: ExpenseFormProps) {
  const { bfcacheId } = useRouter();
  const [savedCount, setSavedCount] = React.useState(0);
  return (
    <ExpenseFormFields
      key={`${bfcacheId}-${savedCount}`}
      {...props}
      onSaved={() => setSavedCount((count) => count + 1)}
    />
  );
}

function ExpenseFormFields({
  trips,
  currentUserId,
  defaultTripId,
  initialExpense,
  onSuccess,
  onCancel,
  onSaved,
}: ExpenseFormProps & { onSaved: () => void }) {
  const router = useRouter();
  const formId = React.useId();
  const isEditing = Boolean(initialExpense);

  const [tripId, setTripId] = React.useState(
    initialExpense?.tripId ?? defaultTripId ?? trips[0]?.id ?? "",
  );
  const selectedTrip = React.useMemo(
    () => trips.find((t) => t.id === tripId) ?? trips[0],
    [trips, tripId],
  );

  const members = React.useMemo(
    () => selectedTrip?.members ?? [],
    [selectedTrip],
  );

  const [presetsByTrip, setPresetsByTrip] = React.useState<
    Record<string, SplitPresetOption[]>
  >(() => {
    const map: Record<string, SplitPresetOption[]> = {};
    for (const t of trips) {
      map[t.id] = t.presets ?? [];
    }
    return map;
  });

  const tripPresets = presetsByTrip[tripId] ?? [];

  const [title, setTitle] = React.useState(initialExpense?.title ?? "");
  const [currency, setCurrency] = React.useState(
    initialExpense?.currency ?? selectedTrip?.currency ?? "INR",
  );
  const [expenseCurrency, setExpenseCurrency] = React.useState(
    initialExpense?.originalCurrency ??
      initialExpense?.currency ??
      selectedTrip?.currency ??
      "INR",
  );
  const [amountStr, setAmountStr] = React.useState(() => {
    if (!initialExpense) return "";
    const minor =
      initialExpense.originalCurrency && initialExpense.originalAmountMinor
        ? initialExpense.originalAmountMinor
        : initialExpense.amountMinor;
    return (minor / 100).toString();
  });
  const [fxRateStr, setFxRateStr] = React.useState(() => {
    if (initialExpense?.fxRateMicros) {
      return formatFxRate(initialExpense.fxRateMicros);
    }
    return "1";
  });
  const [convertedAmountStr, setConvertedAmountStr] = React.useState(() =>
    initialExpense ? (initialExpense.amountMinor / 100).toString() : "",
  );
  const [fxMode, setFxMode] = React.useState<"rate" | "total">("rate");
  const [category, setCategory] = React.useState(
    initialExpense?.category ?? "FOOD",
  );
  const [expenseDate, setExpenseDate] = React.useState(
    initialExpense?.expenseDate
      ? initialExpense.expenseDate.slice(0, 10)
      : new Date().toISOString().slice(0, 10),
  );
  const [description, setDescription] = React.useState(
    initialExpense?.description ?? "",
  );
  const [receiptUrl, setReceiptUrl] = React.useState(
    initialExpense?.receiptUrl ?? "",
  );
  const [pendingReceiptBlob, setPendingReceiptBlob] =
    React.useState<Blob | null>(null);
  const [pendingReceiptPreviewUrl, setPendingReceiptPreviewUrl] =
    React.useState<string | null>(null);
  const [uploadingReceipt, setUploadingReceipt] = React.useState(false);
  const [showReceiptLinkInput, setShowReceiptLinkInput] = React.useState(
    Boolean(
      initialExpense?.receiptUrl &&
        !initialExpense.receiptUrl.startsWith("/api/trips/"),
    ),
  );
  const [resolveFlagOnSave, setResolveFlagOnSave] = React.useState(false);
  const receiptInputRef = React.useRef<HTMLInputElement | null>(null);
  const [splitMethod, setSplitMethod] = React.useState<SplitMethodType>(() => {
    const initial = initialExpense?.splitMethod ?? "EQUAL";
    return initial === "UNEQUAL" ? "EXACT" : initial;
  });

  // Payers state: map of userId -> major amount string
  const [multiPayerMode, setMultiPayerMode] = React.useState(
    initialExpense ? initialExpense.payers.length > 1 : false,
  );
  const [singlePayerId, setSinglePayerId] = React.useState(
    initialExpense?.payers[0]?.userId ?? currentUserId,
  );
  const [payerAmounts, setPayerAmounts] = React.useState<
    Record<string, string>
  >(() => {
    if (!initialExpense) return {};
    const map: Record<string, string> = {};
    for (const p of initialExpense.payers) {
      map[p.userId] = (p.amountPaidMinor / 100).toString();
    }
    return map;
  });

  // Participants state
  const [selectedParticipants, setSelectedParticipants] = React.useState<
    Set<string>
  >(() => {
    if (initialExpense) {
      return new Set(initialExpense.splits.map((s) => s.userId));
    }
    return new Set(members.map((m) => m.userId));
  });

  // Exact amounts (major string), Percentage values (0-100 string), and Shares ("1", "2", "0.5")
  const [customSplitAmounts, setCustomSplitAmounts] = React.useState<
    Record<string, string>
  >(() => {
    if (!initialExpense) return {};
    const map: Record<string, string> = {};
    for (const s of initialExpense.splits) {
      map[s.userId] = (s.amountOwedMinor / 100).toString();
    }
    return map;
  });

  const [percentageValues, setPercentageValues] = React.useState<
    Record<string, string>
  >(() => {
    if (!initialExpense) return {};
    const map: Record<string, string> = {};
    for (const s of initialExpense.splits) {
      if (s.percentageBps !== null) {
        map[s.userId] = (s.percentageBps / 100).toString();
      }
    }
    return map;
  });

  const [shareValues, setShareValues] = React.useState<Record<string, string>>(
    () => {
      const map: Record<string, string> = {};
      for (const m of members) map[m.userId] = "1";
      if (initialExpense) {
        for (const s of initialExpense.splits) {
          if (s.shareWeightUnits != null) {
            map[s.userId] = (s.shareWeightUnits / 100).toString();
          }
        }
      }
      return map;
    },
  );

  // Itemized bill state
  const [billItems, setBillItems] = React.useState<BillItemDraft[]>(() => {
    if (initialExpense?.items && initialExpense.items.length > 0) {
      return initialExpense.items.map((it) => ({
        key: it.id ?? makeItemKey(),
        name: it.name,
        amountStr: (it.amountMinor / 100).toString(),
        userIds: it.assignees.map((a) => a.userId),
      }));
    }
    return [
      {
        key: makeItemKey(),
        name: "",
        amountStr: "",
        userIds: members.map((m) => m.userId),
      },
    ];
  });
  const [taxStr, setTaxStr] = React.useState(
    initialExpense?.taxMinor ? (initialExpense.taxMinor / 100).toString() : "",
  );
  const [discountStr, setDiscountStr] = React.useState(
    initialExpense?.discountMinor
      ? (initialExpense.discountMinor / 100).toString()
      : "",
  );

  // Save preset UI state
  const [savingPresetOpen, setSavingPresetOpen] = React.useState(false);
  const [presetName, setPresetName] = React.useState("");
  const [presetBusy, setPresetBusy] = React.useState(false);

  // Update members & currency when switching trips (only when creating)
  function handleTripChange(nextTripId: string) {
    setTripId(nextTripId);
    const nextTrip = trips.find((t) => t.id === nextTripId);
    if (!nextTrip || isEditing) return;
    setCurrency(nextTrip.currency);
    setExpenseCurrency(nextTrip.currency);
    setFxRateStr("1");
    setConvertedAmountStr("");
    const nextIds = nextTrip.members.map((m) => m.userId);
    setSelectedParticipants(new Set(nextIds));
    const nextShares: Record<string, string> = {};
    for (const id of nextIds) nextShares[id] = "1";
    setShareValues(nextShares);
    setBillItems([
      { key: makeItemKey(), name: "", amountStr: "", userIds: nextIds },
    ]);
    const hasCurrentUser = nextTrip.members.some(
      (m) => m.userId === currentUserId,
    );
    setSinglePayerId(
      hasCurrentUser ? currentUserId : (nextTrip.members[0]?.userId ?? ""),
    );
    setPayerAmounts({});
  }

  const [idempotencyKey] = React.useState(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`,
  );
  const [error, setError] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (error) haptic("error");
  }, [error]);
  const [submitting, setSubmitting] = React.useState(false);
  // Quick add: the category follows the title ("Petrol" -> Fuel) until you pick one
  const [categoryPicked, setCategoryPicked] = React.useState(isEditing);
  const [showNotes, setShowNotes] = React.useState(
    () => isEditing || Boolean(initialExpense?.description),
  );

  function handleTitleChange(value: string) {
    setTitle(value);
    if (categoryPicked) return;
    const guess = guessCategory(value);
    if (guess) setCategory(guess);
  }

  /** After a new expense: remember the trip and offer to add the next one. */
  function announceSaved(message: string) {
    if (isEditing) {
      toast.success(message);
      return;
    }
    rememberLastTrip(tripId);
    toast.success(
      message,
      onSuccess
        ? undefined
        : {
            action: {
              label: "Add another",
              onClick: () =>
                router.push(`/expenses/new?tripId=${encodeURIComponent(tripId)}`),
            },
          },
    );
  }

  const isForeignCurrency = expenseCurrency !== currency;

  const manualInputMinor = React.useMemo(() => {
    try {
      const n = Number(amountStr);
      if (!amountStr || !Number.isFinite(n) || n <= 0) return 0;
      return majorToMinor(amountStr);
    } catch {
      return 0;
    }
  }, [amountStr]);

  // Itemized bill live math (entered in expenseCurrency)
  const itemizedPreview = React.useMemo(() => {
    let subtotalMinor = 0;
    const validItems: Array<{
      name: string;
      amountMinor: number;
      userIds: string[];
    }> = [];

    for (const it of billItems) {
      let amt = 0;
      try {
        if (it.amountStr.trim() && Number(it.amountStr) > 0) {
          amt = majorToMinor(it.amountStr);
        }
      } catch {
        amt = 0;
      }
      if (amt > 0) {
        subtotalMinor += amt;
        if (it.name.trim() && it.userIds.length > 0) {
          validItems.push({
            name: it.name.trim(),
            amountMinor: amt,
            userIds: it.userIds,
          });
        }
      }
    }

    let taxMinor = 0;
    let discountMinor = 0;
    try {
      const t = parseOptionalMinor(taxStr);
      if (!Number.isNaN(t)) taxMinor = t;
    } catch {
      taxMinor = 0;
    }
    try {
      const d = parseOptionalMinor(discountStr);
      if (!Number.isNaN(d)) discountMinor = d;
    } catch {
      discountMinor = 0;
    }

    const totalMinor = subtotalMinor + taxMinor - discountMinor;
    let perPerson: Record<string, number> = {};

    if (
      validItems.length === billItems.length &&
      totalMinor > 0 &&
      validItems.length > 0
    ) {
      try {
        const splits = calculateItemizedSplits({
          totalAmountMinor: totalMinor,
          items: validItems,
          taxMinor,
          discountMinor,
        });
        perPerson = Object.fromEntries(
          splits.map((s) => [s.userId, s.amountOwedMinor]),
        );
      } catch {
        perPerson = {};
      }
    }

    return {
      subtotalMinor,
      taxMinor,
      discountMinor,
      totalMinor,
      perPerson,
    };
  }, [billItems, taxStr, discountStr]);

  const enteredMinor =
    splitMethod === "ITEMIZED"
      ? itemizedPreview.totalMinor
      : manualInputMinor;

  const fxRateMicros = React.useMemo(() => {
    const rate = Number(fxRateStr);
    if (!Number.isFinite(rate) || rate <= 0) return 0;
    return Math.round(rate * FX_SCALE);
  }, [fxRateStr]);

  const totalMinor = React.useMemo(() => {
    if (!isForeignCurrency) return enteredMinor;
    if (fxMode === "rate" && enteredMinor > 0 && fxRateMicros > 0) {
      try {
        return convertMinorWithFxRate(enteredMinor, fxRateMicros);
      } catch {
        return 0;
      }
    }
    try {
      const n = Number(convertedAmountStr);
      if (convertedAmountStr.trim() && Number.isFinite(n) && n > 0) {
        return majorToMinor(convertedAmountStr);
      }
    } catch {
      // fall through
    }
    if (enteredMinor > 0 && fxRateMicros > 0) {
      try {
        return convertMinorWithFxRate(enteredMinor, fxRateMicros);
      } catch {
        return 0;
      }
    }
    return 0;
  }, [isForeignCurrency, fxMode, enteredMinor, convertedAmountStr, fxRateMicros]);

  function handleForeignAmountChange(nextAmountStr: string) {
    setAmountStr(nextAmountStr);
    if (!isForeignCurrency) return;
    if (fxMode === "rate") {
      try {
        const n = Number(nextAmountStr);
        if (nextAmountStr && Number.isFinite(n) && n > 0 && fxRateMicros > 0) {
          const converted = convertMinorWithFxRate(
            majorToMinor(nextAmountStr),
            fxRateMicros,
          );
          setConvertedAmountStr((converted / 100).toFixed(2));
        } else {
          setConvertedAmountStr("");
        }
      } catch {
        setConvertedAmountStr("");
      }
    }
  }

  function handleFxRateChange(nextRateStr: string) {
    setFxMode("rate");
    setFxRateStr(nextRateStr);
    const rate = Number(nextRateStr);
    if (enteredMinor > 0 && Number.isFinite(rate) && rate > 0) {
      try {
        const converted = convertMinorWithFxRate(
          enteredMinor,
          Math.round(rate * FX_SCALE),
        );
        setConvertedAmountStr((converted / 100).toFixed(2));
      } catch {
        // ignore intermediate invalid typing
      }
    }
  }

  function handleConvertedAmountChange(nextConvertedStr: string) {
    setFxMode("total");
    setConvertedAmountStr(nextConvertedStr);
    try {
      const n = Number(nextConvertedStr);
      if (
        enteredMinor > 0 &&
        nextConvertedStr.trim() &&
        Number.isFinite(n) &&
        n > 0
      ) {
        const convertedMinor = majorToMinor(nextConvertedStr);
        const derivedMicros = computeFxRateMicros(enteredMinor, convertedMinor);
        setFxRateStr(formatFxRate(derivedMicros));
      }
    } catch {
      // ignore intermediate invalid typing
    }
  }

  const displayedConvertedAmountStr =
    isForeignCurrency && fxMode === "rate"
      ? totalMinor > 0
        ? (totalMinor / 100).toFixed(2)
        : ""
      : convertedAmountStr;

  const participantList = members.filter((m) =>
    selectedParticipants.has(m.userId),
  );

  // Live share amounts for SHARES tab
  const sharePreviewByUserId = React.useMemo(() => {
    if (splitMethod !== "SHARES" || totalMinor <= 0 || participantList.length === 0) {
      return {} as Record<string, number>;
    }
    const entries = participantList.map((m) => {
      const raw = Number(shareValues[m.userId] ?? "1");
      const weight =
        Number.isFinite(raw) && raw >= 0 ? Math.round(raw * 100) : 0;
      return { userId: m.userId, shareWeightUnits: weight };
    });
    const totalWeight = entries.reduce((acc, e) => acc + e.shareWeightUnits, 0);
    if (totalWeight <= 0) return {} as Record<string, number>;
    try {
      const splits = calculateSplits({
        totalAmountMinor: totalMinor,
        splitMethod: "SHARES",
        participants: entries,
      });
      return Object.fromEntries(
        splits.map((s) => [s.userId, s.amountOwedMinor]),
      );
    } catch {
      return {} as Record<string, number>;
    }
  }, [splitMethod, totalMinor, participantList, shareValues]);

  const totalShares = participantList.reduce((acc, m) => {
    const val = Number(shareValues[m.userId] ?? "1");
    return acc + (Number.isFinite(val) && val > 0 ? val : 0);
  }, 0);

  const toggleParticipant = (userId: string) => {
    setSelectedParticipants((prev) => {
      const next = new Set(prev);
      if (next.has(userId)) {
        next.delete(userId);
      } else {
        next.add(userId);
      }
      return next;
    });
  };

  function applyPreset(preset: SplitPresetOption) {
    const memberSet = new Set(members.map((m) => m.userId));
    const validMembers = preset.members.filter((pm) => memberSet.has(pm.userId));
    if (validMembers.length === 0) return;
    setSelectedParticipants(new Set(validMembers.map((pm) => pm.userId)));
    setShareValues((prev) => {
      const next = { ...prev };
      for (const pm of validMembers) {
        next[pm.userId] = (pm.weight / 100).toString();
      }
      return next;
    });
    toast.success(`Applied "${preset.name}"`);
  }

  async function handleSavePreset() {
    const trimmed = presetName.trim();
    if (trimmed.length < 2) {
      toast.error("Enter a preset name (at least 2 characters)");
      return;
    }
    if (participantList.length === 0) {
      toast.error("Select at least one person first");
      return;
    }
    setPresetBusy(true);
    try {
      const res = await fetch(`/api/trips/${tripId}/presets`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          members: participantList.map((m) => {
            const rawShare = Number(shareValues[m.userId] ?? "1");
            const weight =
              splitMethod === "SHARES" &&
              Number.isFinite(rawShare) &&
              rawShare > 0
                ? Math.round(rawShare * 100)
                : 100;
            return { userId: m.userId, weight };
          }),
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Could not save preset");
        return;
      }
      setPresetsByTrip((prev) => ({
        ...prev,
        [tripId]: [...(prev[tripId] ?? []), json.preset],
      }));
      setPresetName("");
      setSavingPresetOpen(false);
      toast.success(`Saved preset "${json.preset.name}"`);
    } catch {
      toast.error("Network error while saving preset");
    } finally {
      setPresetBusy(false);
    }
  }

  async function handleDeletePreset(preset: SplitPresetOption) {
    try {
      const res = await fetch(`/api/trips/${tripId}/presets/${preset.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error("Could not delete preset");
        return;
      }
      setPresetsByTrip((prev) => ({
        ...prev,
        [tripId]: (prev[tripId] ?? []).filter((p) => p.id !== preset.id),
      }));
      toast.success(`Removed "${preset.name}"`);
    } catch {
      toast.error("Network error while deleting preset");
    }
  }

  function updateShareDelta(userId: string, delta: number) {
    setShareValues((prev) => {
      const current = Number(prev[userId] ?? "1");
      const base = Number.isFinite(current) ? current : 1;
      const next = Math.max(0, Math.round((base + delta) * 100) / 100);
      return { ...prev, [userId]: next.toString() };
    });
  }

  function toggleItemUser(itemKey: string, userId: string) {
    setBillItems((prev) =>
      prev.map((it) => {
        if (it.key !== itemKey) return it;
        const exists = it.userIds.includes(userId);
        return {
          ...it,
          userIds: exists
            ? it.userIds.filter((id) => id !== userId)
            : [...it.userIds, userId],
        };
      }),
    );
  }

  React.useEffect(() => {
    return () => {
      if (pendingReceiptPreviewUrl) {
        URL.revokeObjectURL(pendingReceiptPreviewUrl);
      }
    };
  }, [pendingReceiptPreviewUrl]);

  async function handleReceiptFileChange(
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !tripId) return;

    setUploadingReceipt(true);
    try {
      const prepared = await compressReceiptImage(file);

      if (!isEditing && typeof navigator !== "undefined" && !navigator.onLine) {
        const preview = URL.createObjectURL(prepared);
        setPendingReceiptBlob(prepared);
        setPendingReceiptPreviewUrl(preview);
        setReceiptUrl("");
        toast.info("Receipt saved locally — will upload when online");
        return;
      }

      const body = new FormData();
      body.append("file", prepared);
      const res = await fetch(`/api/trips/${tripId}/receipts`, {
        method: "POST",
        body,
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json.error || "Could not upload receipt photo");
        return;
      }
      setPendingReceiptBlob(null);
      setPendingReceiptPreviewUrl(null);
      setReceiptUrl(json.url);
      setShowReceiptLinkInput(false);
      toast.success("Receipt photo attached");
    } catch {
      if (!isEditing) {
        const preview = URL.createObjectURL(file);
        setPendingReceiptBlob(file);
        setPendingReceiptPreviewUrl(preview);
        setReceiptUrl("");
        toast.info("Offline — receipt saved locally for auto-sync");
      } else {
        toast.error("Network error while uploading receipt");
      }
    } finally {
      setUploadingReceipt(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!tripId) {
      setError("Please select a trip");
      return;
    }

    let submitTotalMinor = totalMinor;
    let itemizedPayload:
      | {
          items: Array<{ name: string; amountMinor: number; userIds: string[] }>;
          taxMinor: number;
          discountMinor: number;
        }
      | undefined;

    if (splitMethod === "ITEMIZED") {
      if (billItems.length === 0) {
        setError("Add at least one bill item");
        return;
      }
      const parsedItems: Array<{
        name: string;
        amountMinor: number;
        userIds: string[];
      }> = [];
      let subtotalMinor = 0;

      for (const it of billItems) {
        if (!it.name.trim()) {
          setError("Every bill item needs a name");
          return;
        }
        let itemAmt = 0;
        try {
          itemAmt = majorToMinor(it.amountStr);
        } catch {
          setError(`Enter a valid amount for "${it.name}"`);
          return;
        }
        if (itemAmt <= 0) {
          setError(`Amount for "${it.name}" must be greater than zero`);
          return;
        }
        if (it.userIds.length === 0) {
          setError(`Pick at least one person for "${it.name}"`);
          return;
        }
        subtotalMinor += itemAmt;
        parsedItems.push({
          name: it.name.trim(),
          amountMinor: itemAmt,
          userIds: it.userIds,
        });
      }

      let taxMinor = 0;
      let discountMinor = 0;
      try {
        taxMinor = parseOptionalMinor(taxStr);
        if (Number.isNaN(taxMinor)) {
          setError("Enter a valid non-negative tax / tip amount");
          return;
        }
      } catch {
        setError("Enter a valid tax / tip amount");
        return;
      }
      try {
        discountMinor = parseOptionalMinor(discountStr);
        if (Number.isNaN(discountMinor)) {
          setError("Enter a valid non-negative discount amount");
          return;
        }
      } catch {
        setError("Enter a valid discount amount");
        return;
      }

      const foreignCalculatedTotal = subtotalMinor + taxMinor - discountMinor;
      if (foreignCalculatedTotal <= 0) {
        setError("Discount cannot exceed items subtotal plus tax");
        return;
      }

      if (!isForeignCurrency) {
        submitTotalMinor = foreignCalculatedTotal;
      } else if (submitTotalMinor <= 0) {
        setError(
          `Enter the exchange rate or converted ${currency} total for this bill`,
        );
        return;
      }

      itemizedPayload = {
        items: parsedItems,
        taxMinor,
        discountMinor,
      };
    } else {
      if (isForeignCurrency && manualInputMinor <= 0) {
        setError(`Enter a valid positive amount in ${expenseCurrency}`);
        return;
      }
      if (submitTotalMinor <= 0) {
        setError(
          isForeignCurrency
            ? `Enter the exchange rate or converted ${currency} total`
            : "Enter a valid positive amount",
        );
        return;
      }
      if (participantList.length === 0) {
        setError("Select at least one participant");
        return;
      }
    }

    let fxPayload:
      | {
          originalAmountMinor: number;
          originalCurrency: string;
          fxRateMicros: number;
        }
      | undefined;

    if (isForeignCurrency) {
      const foreignTotal =
        splitMethod === "ITEMIZED"
          ? itemizedPreview.totalMinor
          : manualInputMinor;
      const derivedRate =
        fxRateMicros > 0
          ? fxRateMicros
          : computeFxRateMicros(foreignTotal, submitTotalMinor);
      fxPayload = {
        originalAmountMinor: foreignTotal,
        originalCurrency: expenseCurrency,
        fxRateMicros: derivedRate,
      };
    }

    // Build payers
    let payersPayload: { userId: string; amountPaidMinor: number }[] = [];
    if (!multiPayerMode) {
      if (!singlePayerId) {
        setError("Select who paid for this expense");
        return;
      }
      payersPayload = [
        { userId: singlePayerId, amountPaidMinor: submitTotalMinor },
      ];
    } else {
      for (const m of members) {
        const val = payerAmounts[m.userId];
        if (val && Number(val) > 0) {
          payersPayload.push({
            userId: m.userId,
            amountPaidMinor: majorToMinor(val),
          });
        }
      }
      const paidSum = payersPayload.reduce(
        (acc, p) => acc + p.amountPaidMinor,
        0,
      );
      if (payersPayload.length === 0) {
        setError("Enter payment amounts for at least one payer");
        return;
      }
      if (paidSum !== submitTotalMinor) {
        setError(
          `Total paid (${formatMinorCurrency(paidSum, currency)}) must equal expense amount (${formatMinorCurrency(submitTotalMinor, currency)})`,
        );
        return;
      }
    }

    // Build participants & splits
    const participantsPayload =
      splitMethod === "ITEMIZED"
        ? []
        : participantList.map((m) => {
            if (splitMethod === "EQUAL") {
              return { userId: m.userId };
            }
            if (splitMethod === "PERCENTAGE") {
              const pct = Number(percentageValues[m.userId] || 0);
              return {
                userId: m.userId,
                percentageBps: Math.round(pct * 100),
              };
            }
            if (splitMethod === "SHARES") {
              const shares = Number(shareValues[m.userId] ?? "1");
              return {
                userId: m.userId,
                shareWeightUnits:
                  Number.isFinite(shares) && shares >= 0
                    ? Math.round(shares * 100)
                    : 0,
              };
            }
            const amtStr = customSplitAmounts[m.userId] || "0";
            return {
              userId: m.userId,
              amountOwedMinor: majorToMinor(amtStr),
            };
          });

    if (splitMethod === "PERCENTAGE") {
      const totalBps = participantsPayload.reduce(
        (acc, p) => acc + (p.percentageBps ?? 0),
        0,
      );
      if (totalBps !== 10000) {
        setError(
          `Percentages must add up to 100% (currently ${(totalBps / 100).toFixed(2)}%)`,
        );
        return;
      }
    }

    if (splitMethod === "SHARES") {
      const totalW = participantsPayload.reduce(
        (acc, p) => acc + (p.shareWeightUnits ?? 0),
        0,
      );
      if (totalW <= 0) {
        setError("Total shares must be greater than zero");
        return;
      }
    }

    if (splitMethod === "EXACT" || splitMethod === "UNEQUAL") {
      const splitSum = participantsPayload.reduce(
        (acc, p) => acc + (p.amountOwedMinor ?? 0),
        0,
      );
      if (splitSum !== submitTotalMinor) {
        setError(
          `Split amounts (${formatMinorCurrency(splitSum, currency)}) must equal ${formatMinorCurrency(submitTotalMinor, currency)}`,
        );
        return;
      }
    }

    setSubmitting(true);
    const requestPayload: Record<string, unknown> = {
      title,
      description: description || null,
      amountMinor: submitTotalMinor,
      currency,
      category,
      splitMethod,
      expenseDate,
      receiptUrl: receiptUrl || null,
      ...(isEditing ? {} : { idempotencyKey }),
      payers: payersPayload,
      participants: participantsPayload,
      ...(itemizedPayload ? itemizedPayload : {}),
      ...(fxPayload
        ? fxPayload
        : {
            originalAmountMinor: null,
            originalCurrency: null,
            fxRateMicros: null,
          }),
    };

    const queueOfflineAndFinish = async () => {
      await enqueueOfflineExpense({
        id: idempotencyKey,
        tripId,
        tripName: selectedTrip?.name ?? "Trip",
        title,
        amountMinor: submitTotalMinor,
        currency,
        payload: requestPayload,
        receiptBlob: pendingReceiptBlob,
        createdAt: Date.now(),
      });
      announceSaved("Saved offline — will sync automatically when online");
      haptic("success");
      onSaved();
      if (onSuccess) {
        onSuccess(tripId);
      } else {
        React.startTransition(() => {
          router.push(`/trips/${tripId}`);
        });
      }
    };

    try {
      if (!isEditing && typeof navigator !== "undefined" && !navigator.onLine) {
        await queueOfflineAndFinish();
        return;
      }

      const endpoint = isEditing
        ? `/api/trips/${tripId}/expenses/${initialExpense!.id}`
        : `/api/trips/${tripId}/expenses`;
      const method = isEditing ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestPayload),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save expense");
        return;
      }

      if (isEditing && initialExpense?.isFlagged && resolveFlagOnSave) {
        await fetch(
          `/api/trips/${tripId}/expenses/${initialExpense.id}/flag`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ flagged: false }),
          },
        ).catch(() => null);
      }

      announceSaved(isEditing ? "Expense updated" : "Expense added");
      haptic("success");
      onSaved();
      if (onSuccess) {
        onSuccess(tripId);
      } else {
        React.startTransition(() => {
          router.push(`/trips/${tripId}`);
          router.refresh();
        });
      }
    } catch {
      if (!isEditing) {
        try {
          await queueOfflineAndFinish();
          return;
        } catch {
          // IndexedDB unavailable
        }
      }
      setError("Network error while saving expense");
    } finally {
      setSubmitting(false);
    }
  }

  const payerName = multiPayerMode
    ? "Several people"
    : singlePayerId === currentUserId
      ? "You"
      : (members.find((m) => m.userId === singlePayerId)?.name ?? "Someone");

  const splitSentence =
    totalMinor <= 0
      ? splitMethod === "ITEMIZED"
        ? "Add bill items to calculate the total."
        : "Enter the amount to see each share."
      : splitMethod === "ITEMIZED"
        ? `${payerName} paid ${formatMinorCurrency(totalMinor, currency)}. Itemized across ${billItems.length} ${billItems.length === 1 ? "item" : "items"}.`
        : participantList.length === 0
          ? "Pick who shares this expense."
          : `${payerName} paid ${formatMinorCurrency(totalMinor, currency)}. ${
              splitMethod === "EQUAL"
                ? `${participantList.length === 1 ? "One share" : `${participantList.length} shares`} of ${formatMinorCurrency(Math.floor(totalMinor / participantList.length), currency)}.`
                : splitMethod === "SHARES"
                  ? `Split across ${totalShares} ${totalShares === 1 ? "share" : "shares"}.`
                  : `Split between ${participantList.length}.`
            }`;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Core Expense Details */}
      <Card>
        <CardContent className="space-y-5 pt-5">
          {!isEditing && trips.length > 1 && (
            <div className="space-y-1.5">
              <Label htmlFor={`${formId}-trip`}>Trip</Label>
              <Select
                id={`${formId}-trip`}
                name="trip"
                value={tripId}
                onChange={(e) => handleTripChange(e.target.value)}
              >
                {trips.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </Select>
            </div>
          )}

          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <Label htmlFor={`${formId}-amount`}>
                Amount in {expenseCurrency}
              </Label>
              <Select
                id={`${formId}-currency`}
                aria-label="Expense currency"
                value={expenseCurrency}
                onChange={(e) => {
                  const nextCur = e.target.value;
                  setExpenseCurrency(nextCur);
                  if (nextCur === currency) {
                    setFxRateStr("1");
                    setConvertedAmountStr("");
                  } else if (fxRateStr === "1") {
                    setFxRateStr("");
                    setConvertedAmountStr("");
                  }
                }}
                className="h-11 w-28 text-base font-bold pointer-fine:h-9 pointer-fine:text-sm"
              >
                {SUPPORTED_CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                    {c === currency ? " (trip)" : ""}
                  </option>
                ))}
              </Select>
            </div>
            <Input
              id={`${formId}-amount`}
              name="amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              required={splitMethod !== "ITEMIZED"}
              readOnly={splitMethod === "ITEMIZED"}
              placeholder="0"
              className={cn(
                "h-20 rounded-xl text-5xl font-black tracking-tight tabular-nums [appearance:textfield] sm:text-5xl [&::-webkit-inner-spin-button]:appearance-none",
                splitMethod === "ITEMIZED" && "bg-muted/60 text-muted-foreground",
              )}
              value={
                splitMethod === "ITEMIZED"
                  ? itemizedPreview.totalMinor > 0
                    ? (itemizedPreview.totalMinor / 100).toFixed(2)
                    : ""
                  : amountStr
              }
              onChange={(e) => {
                if (splitMethod !== "ITEMIZED") {
                  handleForeignAmountChange(e.target.value);
                }
              }}
            />
            {splitMethod === "ITEMIZED" && (
              <p className="text-xs text-muted-foreground">
                Calculated automatically from bill items + tax/tip − discount in{" "}
                {expenseCurrency}.
              </p>
            )}

            {isForeignCurrency && (
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-border bg-muted/40 p-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor={`${formId}-fx-rate`} className="text-xs">
                    Exchange rate (1 {expenseCurrency} = ? {currency})
                  </Label>
                  <Input
                    id={`${formId}-fx-rate`}
                    type="number"
                    inputMode="decimal"
                    step="0.0001"
                    min="0.0001"
                    placeholder="e.g. 85.50"
                    className="h-10 font-semibold tabular-nums"
                    value={fxRateStr}
                    onChange={(e) => handleFxRateChange(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`${formId}-fx-total`} className="text-xs">
                    Converted trip total ({currency})
                  </Label>
                  <Input
                    id={`${formId}-fx-total`}
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0.01"
                    placeholder="0.00"
                    className="h-10 font-semibold tabular-nums"
                    value={displayedConvertedAmountStr}
                    onChange={(e) =>
                      handleConvertedAmountChange(e.target.value)
                    }
                  />
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_11rem]">
            <div className="space-y-1.5">
              <Label htmlFor={`${formId}-title`}>What was it for?</Label>
              <Input
                id={`${formId}-title`}
                name="title"
                required
                placeholder="Dinner at Thalassa"
                value={title}
                onChange={(e) => handleTitleChange(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`${formId}-date`}>Date</Label>
              <Input
                id={`${formId}-date`}
                name="date"
                type="date"
                required
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
              />
            </div>
          </div>

          {/* Categories */}
          <fieldset>
            <legend className="mb-2 text-sm font-semibold leading-none">
              Category
            </legend>
            <div
              className={cn(
                "grid grid-cols-4 gap-2",
                !isEditing && "md:grid-cols-8",
              )}
            >
              {EXPENSE_CATEGORIES.map((cat) => {
                const active = category === cat.value;
                return (
                  <button
                    key={cat.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setCategory(cat.value);
                      setCategoryPicked(true);
                    }}
                    className={cn(
                      "flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border-2 px-1 pb-2 pt-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      active
                        ? "border-foreground bg-primary/25"
                        : "border-transparent hover:bg-muted",
                    )}
                  >
                    <CategoryIcon category={cat.value} />
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {showNotes ? (
              <div className="space-y-1.5">
                <Label htmlFor={`${formId}-description`}>
                  Notes (optional)
                </Label>
                <Textarea
                  id={`${formId}-description`}
                  name="description"
                  rows={2}
                  placeholder="Anything your friends should know"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  autoFocus={!isEditing}
                />
              </div>
            ) : (
              <div className="space-y-1.5 sm:pt-6">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowNotes(true)}
                  className="h-11 w-full justify-start pointer-fine:h-9 sm:w-auto"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add a note
                </Button>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor={`${formId}-receiptUrl`}>
                Receipt photo or link (optional)
              </Label>

              <input
                ref={receiptInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                className="sr-only"
                onChange={handleReceiptFileChange}
                aria-label="Upload receipt photo"
              />

              {receiptUrl || pendingReceiptPreviewUrl ? (
                <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/40 p-2.5">
                  {receiptUrl.startsWith("/api/trips/") ||
                  pendingReceiptPreviewUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={pendingReceiptPreviewUrl || receiptUrl}
                      alt="Uploaded receipt preview"
                      className="h-14 w-14 shrink-0 rounded-lg border border-border object-cover bg-background"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-border bg-background">
                      <Link2 className="h-5 w-5 text-muted-foreground" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {pendingReceiptPreviewUrl
                        ? "Receipt saved offline (uploads on sync)"
                        : receiptUrl.startsWith("/api/trips/")
                          ? "Receipt photo attached"
                          : receiptUrl}
                    </p>
                    <div className="mt-1 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => receiptInputRef.current?.click()}
                        disabled={uploadingReceipt}
                        className="cursor-pointer text-xs font-bold text-sign hover:underline"
                      >
                        Replace photo
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReceiptUrl("");
                          setPendingReceiptBlob(null);
                          setPendingReceiptPreviewUrl(null);
                        }}
                        className="cursor-pointer text-xs font-bold text-negative hover:underline"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    loading={uploadingReceipt}
                    onClick={() => receiptInputRef.current?.click()}
                  >
                    <Camera className="h-4 w-4" />
                    {uploadingReceipt ? "Uploading…" : "Upload bill photo"}
                  </Button>
                  <button
                    type="button"
                    onClick={() => setShowReceiptLinkInput((v) => !v)}
                    className="cursor-pointer text-xs font-bold text-muted-foreground underline-offset-4 hover:underline"
                  >
                    {showReceiptLinkInput ? "Hide link field" : "Or paste link"}
                  </button>
                </div>
              )}

              {showReceiptLinkInput && !receiptUrl.startsWith("/api/trips/") && (
                <Input
                  id={`${formId}-receiptUrl`}
                  name="receiptUrl"
                  type="url"
                  placeholder="https://..."
                  value={receiptUrl}
                  onChange={(e) => setReceiptUrl(e.target.value)}
                />
              )}
            </div>
          </div>

          {isEditing && initialExpense?.isFlagged && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-warning/40 bg-warning/10 px-3.5 py-2.5 text-sm">
              <div className="flex items-start gap-2 min-w-0">
                <Flag className="h-4 w-4 shrink-0 mt-0.5 text-warning" />
                <p className="font-medium">
                  Flagged for review
                  {initialExpense.flagReason
                    ? `: "${initialExpense.flagReason}"`
                    : ""}
                </p>
              </div>
              <label className="flex cursor-pointer items-center gap-2 font-semibold">
                <input
                  type="checkbox"
                  checked={resolveFlagOnSave}
                  onChange={(e) => setResolveFlagOnSave(e.target.checked)}
                  className="h-4 w-4 accent-foreground"
                />
                Resolve flag on save
              </label>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Paid By Section */}
      <Card>
        <CardContent className="pt-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold">Who paid?</h3>
            </div>
            <button
              type="button"
              onClick={() => setMultiPayerMode((v) => !v)}
              className="cursor-pointer py-2 text-sm font-bold text-sign underline-offset-4 hover:underline"
            >
              {multiPayerMode ? "One person paid" : "More than one person paid"}
            </button>
          </div>

          {!multiPayerMode ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {members.map((m) => {
                const selected = singlePayerId === m.userId;
                return (
                  <button
                    key={m.userId}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setSinglePayerId(m.userId)}
                    className={cn(
                      "flex min-h-12 cursor-pointer items-center gap-2.5 rounded-xl border-2 px-2.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
                      selected
                        ? "border-foreground bg-primary/25"
                        : "border-border bg-card hover:bg-muted",
                    )}
                  >
                    <Avatar name={m.name} avatarUrl={m.avatarUrl} size="xs" />
                    <span className="truncate text-sm font-semibold">
                      {m.name}
                    </span>
                    {m.isGuest && (
                      <Badge variant="outline" className="ml-auto shrink-0 text-[10px]">
                        Guest
                      </Badge>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-2.5">
              {members.map((m) => (
                <div
                  key={m.userId}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/60 px-3 py-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={m.name} avatarUrl={m.avatarUrl} size="xs" />
                    <span className="truncate text-sm font-semibold">
                      {m.name}
                    </span>
                    {m.isGuest && (
                      <Badge variant="outline" className="shrink-0 text-[10px]">
                        Guest
                      </Badge>
                    )}
                  </div>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    className="w-32 h-10 text-right font-semibold tabular-nums"
                    value={payerAmounts[m.userId] ?? ""}
                    onChange={(e) =>
                      setPayerAmounts((prev) => ({
                        ...prev,
                        [m.userId]: e.target.value,
                      }))
                    }
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Participants & Split Method */}
      <Card>
        <CardContent className="pt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="text-lg font-bold">
                {splitMethod === "ITEMIZED"
                  ? "Itemized bill"
                  : `Split between ${participantList.length} ${participantList.length === 1 ? "person" : "people"}`}
              </h3>
            </div>
            {splitMethod !== "ITEMIZED" && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setSelectedParticipants(
                      new Set(members.map((m) => m.userId)),
                    )
                  }
                  className="cursor-pointer px-1 py-2 text-sm font-bold text-sign underline-offset-4 hover:underline"
                >
                  Everyone
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedParticipants(new Set())}
                  className="cursor-pointer px-1 py-2 text-sm font-bold text-muted-foreground underline-offset-4 hover:underline"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => setSavingPresetOpen((v) => !v)}
                  className="inline-flex cursor-pointer items-center gap-1 px-1 py-2 text-sm font-bold text-sign underline-offset-4 hover:underline"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  Save preset
                </button>
              </div>
            )}
          </div>

          {/* Saved Split Presets */}
          {splitMethod !== "ITEMIZED" &&
            (tripPresets.length > 0 || savingPresetOpen) && (
              <div className="space-y-2.5 rounded-xl border border-border bg-muted/40 p-3">
                {tripPresets.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-xs font-semibold text-muted-foreground">
                      Presets:
                    </span>
                    {tripPresets.map((preset) => (
                      <div
                        key={preset.id}
                        className="inline-flex items-center rounded-full border border-border bg-card text-xs font-semibold"
                      >
                        <button
                          type="button"
                          onClick={() => applyPreset(preset)}
                          className="cursor-pointer rounded-l-full px-2.5 py-1 hover:bg-muted"
                        >
                          {preset.name} ({preset.members.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeletePreset(preset)}
                          aria-label={`Delete preset ${preset.name}`}
                          className="cursor-pointer rounded-r-full border-l border-border px-1.5 py-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {savingPresetOpen && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      placeholder="Preset name (e.g. Car 1, Drinkers)"
                      value={presetName}
                      onChange={(e) => setPresetName(e.target.value)}
                      className="h-9 min-w-44 flex-1 text-sm"
                    />
                    <Button
                      type="button"
                      size="sm"
                      loading={presetBusy}
                      onClick={() => void handleSavePreset()}
                    >
                      Save
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setSavingPresetOpen(false);
                        setPresetName("");
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                )}
              </div>
            )}

          {/* Split Method Tabs */}
          <Tabs
            value={splitMethod}
            onValueChange={(val) => setSplitMethod(val as SplitMethodType)}
          >
            <div className="-mx-2 overflow-x-auto px-2 [scrollbar-width:none] sm:mx-0 sm:px-0">
              <TabsList className="inline-flex min-w-full sm:grid sm:w-full sm:grid-cols-5">
                <TabsTrigger value="EQUAL">Equally</TabsTrigger>
                <TabsTrigger value="SHARES">Shares</TabsTrigger>
                <TabsTrigger value="ITEMIZED">Itemized</TabsTrigger>
                <TabsTrigger value="PERCENTAGE">By %</TabsTrigger>
                <TabsTrigger value="EXACT">Exact</TabsTrigger>
              </TabsList>
            </div>

            <TabsContent value={splitMethod} className="mt-4 space-y-4">
              {splitMethod === "ITEMIZED" ? (
                <div className="space-y-4">
                  <div className="space-y-3">
                    {billItems.map((item, idx) => (
                      <div
                        key={item.key}
                        className="rounded-xl border border-border bg-muted/35 p-3 space-y-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <Input
                            placeholder={`Item ${idx + 1} (e.g. Starters)`}
                            value={item.name}
                            onChange={(e) =>
                              setBillItems((prev) =>
                                prev.map((it) =>
                                  it.key === item.key
                                    ? { ...it, name: e.target.value }
                                    : it,
                                ),
                              )
                            }
                            aria-label={`Item ${idx + 1} name`}
                          />
                          <Input
                            type="number"
                            step="0.01"
                            min="0.01"
                            placeholder="0.00"
                            className="w-22 shrink-0 text-right font-semibold tabular-nums min-[380px]:w-28"
                            value={item.amountStr}
                            onChange={(e) =>
                              setBillItems((prev) =>
                                prev.map((it) =>
                                  it.key === item.key
                                    ? { ...it, amountStr: e.target.value }
                                    : it,
                                ),
                              )
                            }
                            aria-label={`Item ${idx + 1} amount`}
                          />
                          {billItems.length > 1 && (
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() =>
                                setBillItems((prev) =>
                                  prev.filter((it) => it.key !== item.key),
                                )
                              }
                              aria-label={`Remove item ${idx + 1}`}
                            >
                              <Trash2 className="h-4 w-4 text-muted-foreground" />
                            </Button>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              setBillItems((prev) =>
                                prev.map((it) =>
                                  it.key === item.key
                                    ? {
                                        ...it,
                                        userIds:
                                          it.userIds.length === members.length
                                            ? []
                                            : members.map((m) => m.userId),
                                      }
                                    : it,
                                ),
                              )
                            }
                            className="cursor-pointer rounded-full border border-border bg-background px-2.5 py-1 text-xs font-bold text-sign hover:bg-muted"
                          >
                            {item.userIds.length === members.length
                              ? "Unselect all"
                              : "All"}
                          </button>
                          {members.map((m) => {
                            const active = item.userIds.includes(m.userId);
                            return (
                              <button
                                key={m.userId}
                                type="button"
                                aria-pressed={active}
                                onClick={() => toggleItemUser(item.key, m.userId)}
                                className={cn(
                                  "cursor-pointer rounded-full border px-2.5 py-1 text-xs font-semibold transition-colors",
                                  active
                                    ? "border-foreground bg-primary/25 text-foreground"
                                    : "border-border bg-card text-muted-foreground hover:bg-muted",
                                )}
                              >
                                {m.name}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setBillItems((prev) => [
                          ...prev,
                          {
                            key: makeItemKey(),
                            name: "",
                            amountStr: "",
                            userIds: members.map((m) => m.userId),
                          },
                        ])
                      }
                    >
                      <Plus className="h-4 w-4" />
                      Add item
                    </Button>

                    {tripPresets.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs text-muted-foreground">
                          Assign last item:
                        </span>
                        {tripPresets.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              const ids = preset.members.map((pm) => pm.userId);
                              setBillItems((prev) =>
                                prev.map((it, i) =>
                                  i === prev.length - 1
                                    ? { ...it, userIds: ids }
                                    : it,
                                ),
                              );
                            }}
                            className="cursor-pointer rounded-full border border-border bg-card px-2.5 py-0.5 text-xs font-semibold hover:bg-muted"
                          >
                            {preset.name}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor={`${formId}-tax`}>
                        Tax / GST / Tip (+)
                      </Label>
                      <Input
                        id={`${formId}-tax`}
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        className="tabular-nums"
                        value={taxStr}
                        onChange={(e) => setTaxStr(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor={`${formId}-discount`}>
                        Coupon / Discount (−)
                      </Label>
                      <Input
                        id={`${formId}-discount`}
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        className="tabular-nums"
                        value={discountStr}
                        onChange={(e) => setDiscountStr(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-border bg-muted/50 p-3.5 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Items subtotal</span>
                      <span className="font-semibold tabular-nums">
                        {formatMinorCurrency(
                          itemizedPreview.subtotalMinor,
                          currency,
                        )}
                      </span>
                    </div>
                    {itemizedPreview.taxMinor > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Tax / Tip</span>
                        <span className="font-semibold tabular-nums">
                          +
                          {formatMinorCurrency(
                            itemizedPreview.taxMinor,
                            currency,
                          )}
                        </span>
                      </div>
                    )}
                    {itemizedPreview.discountMinor > 0 && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Discount</span>
                        <span className="font-semibold tabular-nums text-positive">
                          −
                          {formatMinorCurrency(
                            itemizedPreview.discountMinor,
                            currency,
                          )}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-border pt-2 font-bold">
                      <span>Bill total</span>
                      <span className="tabular-nums">
                        {formatMinorCurrency(
                          Math.max(0, itemizedPreview.totalMinor),
                          currency,
                        )}
                      </span>
                    </div>

                    {Object.keys(itemizedPreview.perPerson).length > 0 && (
                      <div className="border-t border-border pt-2 space-y-1">
                        <p className="text-xs font-semibold text-muted-foreground">
                          Per-person breakdown
                        </p>
                        <div className="grid grid-cols-1 gap-x-4 gap-y-1 min-[380px]:grid-cols-2">
                          {members
                            .filter(
                              (m) =>
                                (itemizedPreview.perPerson[m.userId] ?? 0) > 0,
                            )
                            .map((m) => (
                              <div
                                key={m.userId}
                                className="flex items-center justify-between text-xs"
                              >
                                <span className="truncate">{m.name}</span>
                                <span className="font-bold tabular-nums">
                                  {formatMinorCurrency(
                                    itemizedPreview.perPerson[m.userId] ?? 0,
                                    currency,
                                  )}
                                </span>
                              </div>
                            ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  {/* Live Allocation Helper */}
                  {totalMinor > 0 && splitMethod !== "EQUAL" && (
                    <div className="flex items-center justify-between rounded-lg bg-muted px-3 py-2 text-sm">
                      <span className="text-muted-foreground">
                        {splitMethod === "PERCENTAGE"
                          ? "Must add up to 100%"
                          : splitMethod === "SHARES"
                            ? `Split proportionally across ${totalShares} ${totalShares === 1 ? "share" : "shares"}`
                            : `Must add up to ${formatMinorCurrency(totalMinor, currency)}`}
                      </span>
                      {splitMethod === "SHARES" ? (
                        <Badge
                          variant={totalShares > 0 ? "positive" : "warning"}
                          className="tabular-nums"
                        >
                          {totalShares > 0
                            ? `${totalShares} ${totalShares === 1 ? "share" : "shares"}`
                            : "Enter shares"}
                        </Badge>
                      ) : splitMethod === "PERCENTAGE" ? (
                        (() => {
                          const totalPct = participantList.reduce(
                            (acc, m) =>
                              acc + (Number(percentageValues[m.userId]) || 0),
                            0,
                          );
                          const diff = Math.round((100 - totalPct) * 100) / 100;
                          return (
                            <Badge
                              variant={
                                Math.abs(diff) < 0.01 ? "positive" : "warning"
                              }
                              className="tabular-nums"
                            >
                              {Math.abs(diff) < 0.01
                                ? "100% allocated"
                                : `${diff > 0 ? `${diff}% left` : `${Math.abs(diff)}% over`}`}
                            </Badge>
                          );
                        })()
                      ) : (
                        (() => {
                          const allocatedMinor = participantList.reduce(
                            (acc, m) => {
                              try {
                                const val = customSplitAmounts[m.userId];
                                return acc + (val ? majorToMinor(val) : 0);
                              } catch {
                                return acc;
                              }
                            },
                            0,
                          );
                          const diffMinor = totalMinor - allocatedMinor;
                          return (
                            <Badge
                              variant={diffMinor === 0 ? "positive" : "warning"}
                              className="tabular-nums"
                            >
                              {diffMinor === 0
                                ? "Balanced"
                                : diffMinor > 0
                                  ? `${formatMinorCurrency(diffMinor, currency)} left`
                                  : `${formatMinorCurrency(Math.abs(diffMinor), currency)} over`}
                            </Badge>
                          );
                        })()
                      )}
                    </div>
                  )}

                  {/* Participant Rows */}
                  <div className="space-y-2">
                    {members.map((m) => {
                      const included = selectedParticipants.has(m.userId);
                      const equalShareMinor =
                        included && participantList.length > 0 && totalMinor > 0
                          ? Math.floor(totalMinor / participantList.length)
                          : 0;

                      return (
                        <div
                          key={m.userId}
                          className={cn(
                            "flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-colors sm:gap-3 sm:px-3",
                            included
                              ? "border-border bg-card"
                              : "border-transparent bg-muted",
                          )}
                        >
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={included}
                            onClick={() => toggleParticipant(m.userId)}
                            className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-md text-left focus-visible:outline-2 focus-visible:outline-ring sm:gap-3"
                          >
                            <span
                              className={cn(
                                "flex h-5 w-5 items-center justify-center rounded-[5px] border transition-colors shrink-0",
                                included
                                  ? "border-road bg-road text-white"
                                  : "border-input bg-card",
                              )}
                            >
                              {included && <Check className="h-3.5 w-3.5" />}
                            </span>
                            <Avatar
                              name={m.name}
                              avatarUrl={m.avatarUrl}
                              size="xs"
                            />
                            <span className="truncate text-sm font-semibold">
                              {m.name}
                            </span>
                            {m.isGuest && (
                              <Badge
                                variant="outline"
                                className="shrink-0 text-[10px]"
                              >
                                Guest
                              </Badge>
                            )}
                          </button>

                          {included && splitMethod === "EQUAL" && (
                            <span className="shrink-0 text-sm font-bold tabular-nums sm:text-base">
                              {formatMinorCurrency(equalShareMinor, currency)}
                            </span>
                          )}

                          {included && splitMethod === "SHARES" && (
                            <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => updateShareDelta(m.userId, -0.5)}
                                aria-label={`Decrease shares for ${m.name}`}
                                className="h-9 w-9 px-0 sm:h-8 sm:w-8"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </Button>
                              <Input
                                type="number"
                                step="0.5"
                                min="0"
                                className="h-9 w-12 text-center font-semibold tabular-nums min-[380px]:w-16 sm:h-8"
                                value={shareValues[m.userId] ?? "1"}
                                onChange={(e) =>
                                  setShareValues((prev) => ({
                                    ...prev,
                                    [m.userId]: e.target.value,
                                  }))
                                }
                                aria-label={`Shares for ${m.name}`}
                              />
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => updateShareDelta(m.userId, 0.5)}
                                aria-label={`Increase shares for ${m.name}`}
                                className="h-9 w-9 px-0 sm:h-8 sm:w-8"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </Button>
                              {totalMinor > 0 && (
                                <span className="hidden w-20 text-right text-xs font-bold tabular-nums text-muted-foreground sm:inline">
                                  {formatMinorCurrency(
                                    sharePreviewByUserId[m.userId] ?? 0,
                                    currency,
                                  )}
                                </span>
                              )}
                            </div>
                          )}

                          {included &&
                            (splitMethod === "EXACT" ||
                              splitMethod === "UNEQUAL") && (
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                placeholder="0.00"
                                className="h-10 w-24 shrink-0 text-right font-semibold tabular-nums min-[380px]:w-28"
                                value={customSplitAmounts[m.userId] ?? ""}
                                onChange={(e) =>
                                  setCustomSplitAmounts((prev) => ({
                                    ...prev,
                                    [m.userId]: e.target.value,
                                  }))
                                }
                              />
                            )}

                          {included && splitMethod === "PERCENTAGE" && (
                            <div className="flex shrink-0 items-center gap-1.5">
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                max="100"
                                placeholder="0"
                                className="h-10 w-16 text-right font-semibold tabular-nums min-[380px]:w-20"
                                value={percentageValues[m.userId] ?? ""}
                                onChange={(e) =>
                                  setPercentageValues((prev) => ({
                                    ...prev,
                                    [m.userId]: e.target.value,
                                  }))
                                }
                              />
                              <span className="text-xs text-muted-foreground">
                                %
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-negative/25 bg-negative/8 px-4 py-3 text-sm font-medium text-negative"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <div
        className={cn(
          "sticky short:static z-20 flex items-center justify-between gap-x-4 gap-y-2.5 rounded-2xl bg-road p-2.5 pl-4 text-road-foreground shadow-lg",
          // Clear of the phone navigation bar, except inside the edit dialog
          isEditing
            ? "bottom-0 max-sm:flex-wrap"
            : "bottom-[calc(4.5rem+env(safe-area-inset-bottom))] max-[380px]:flex-wrap lg:bottom-5",
        )}
      >
        <p className="min-w-0 flex-1 text-sm font-semibold leading-snug tabular-nums">
          {splitSentence}
        </p>
        <div
          className={cn(
            "flex gap-2",
            isEditing ? "max-sm:w-full" : "max-[380px]:w-full",
          )}
        >
          {onCancel && (
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={onCancel}
            >
              Cancel
            </Button>
          )}
          <Button
            type="submit"
            size="lg"
            loading={submitting}
            className={cn(
              isEditing ? "max-sm:flex-1" : "max-[380px]:flex-1",
            )}
          >
            {isEditing ? "Save changes" : "Save expense"}
          </Button>
        </div>
      </div>
    </form>
  );
}
