import { normalizeBillingMonth, normalizeHistoryMonths } from "./calc";

export const ALLOWED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png"];
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB hard limit

export function createEmptyBill() {
  return {
    billingMonth: null,
    unitsConsumed: null,
    amountDue: null,
    dueDate: null,
    history: [],
  };
}

function cleanString(value, maxLength = 60) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  if (
    lower === "null" ||
    lower === "n/a" ||
    lower === "na" ||
    lower === "none" ||
    lower === "unknown" ||
    lower === "unreadable"
  ) {
    return null;
  }
  return trimmed.slice(0, maxLength);
}

function cleanNonNegativeNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  let num = value;
  if (typeof value === "string") {
    const cleaned = value.replace(/,/g, "").replace(/[^\d.-]/g, "").trim();
    if (!cleaned) return null;
    num = Number(cleaned);
  }
  if (typeof num !== "number" || !Number.isFinite(num) || num < 0) {
    return null;
  }
  return Math.round(num * 100) / 100;
}

function sanitizeHistory(rawHistory) {
  if (!Array.isArray(rawHistory)) return [];
  const cleaned = [];
  for (const item of rawHistory) {
    if (!item || typeof item !== "object") continue;
    const month = cleanString(item.month, 30);
    const units = cleanNonNegativeNumber(item.units);
    if (month !== null && units !== null) {
      cleaned.push({ month, units });
    }
    if (cleaned.length >= 13) break;
  }
  return cleaned;
}

/**
 * Strictly sanitizes Gemini extraction output or manual input into the
 * allowed non-PII bill JSON shape. Missing or invalid values become null.
 * Meter readings are intentionally excluded because the sample K-Electric bill
 * page does not include them.
 */
export function sanitizeExtractedBill(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return createEmptyBill();
  }

  const rawMonth = cleanString(raw.billingMonth, 40);
  const normalizedMonth = normalizeBillingMonth(rawMonth) || rawMonth;
  const cleanedHistory = sanitizeHistory(raw.history);

  return {
    billingMonth: normalizedMonth,
    unitsConsumed: cleanNonNegativeNumber(raw.unitsConsumed),
    amountDue: cleanNonNegativeNumber(raw.amountDue),
    dueDate: cleanString(raw.dueDate, 40),
    history: normalizeHistoryMonths(normalizedMonth, cleanedHistory),
  };
}

export function getMissingCoreFields(bill) {
  const labels = [
    ["billingMonth", "Billing month"],
    ["unitsConsumed", "Units consumed"],
    ["amountDue", "Amount payable"],
    ["dueDate", "Due date"],
  ];
  return labels
    .filter(([key]) => bill[key] === null || bill[key] === undefined)
    .map(([key, label]) => ({ key, label }));
}

export function hasAnyBillData(bill) {
  if (!bill) return false;
  return (
    bill.billingMonth !== null ||
    bill.unitsConsumed !== null ||
    bill.amountDue !== null ||
    bill.dueDate !== null ||
    (Array.isArray(bill.history) && bill.history.length > 0)
  );
}
