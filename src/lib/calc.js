/**
 * Plain JavaScript calculation helpers for Bijli Dost.
 * Gemini must NEVER perform arithmetic — all unit math lives here.
 * Note: Never divide amount payable by units to invent a unit price.
 */

function round2(value) {
  return Math.round(value * 100) / 100;
}

/**
 * Smart Unit Monitor calculation using readings taken directly from the meter.
 *
 * Formulas:
 *   usedUnits = today - previous
 *   dailyAverage = usedUnits / daysElapsed
 *   projectedUnits = dailyAverage * cycleDays
 *
 * Rejects decreasing readings (today < previous) and daysElapsed < 1.
 * Handles completed cycles (daysElapsed >= cycleDays) separately.
 */
export function calculateUnitMonitor({
  previousReading,
  todayReading,
  daysElapsed,
  cycleDays = 30,
  planningTarget = null,
}) {
  const prev = Number(previousReading);
  const today = Number(todayReading);
  const days = Number(daysElapsed);
  const cycle = cycleDays === "" || cycleDays === null || cycleDays === undefined ? 30 : Number(cycleDays);

  if (
    previousReading === "" ||
    previousReading === null ||
    previousReading === undefined ||
    !Number.isFinite(prev) ||
    prev < 0
  ) {
    return { valid: false, error: "Please enter a valid last meter reading (0 or higher)." };
  }

  if (
    todayReading === "" ||
    todayReading === null ||
    todayReading === undefined ||
    !Number.isFinite(today) ||
    today < 0
  ) {
    return { valid: false, error: "Please enter a valid meter reading for today (0 or higher)." };
  }

  if (today < prev) {
    return {
      valid: false,
      error: "Today's reading cannot be less than the last meter reading.",
    };
  }

  if (
    daysElapsed === "" ||
    daysElapsed === null ||
    daysElapsed === undefined ||
    !Number.isFinite(days) ||
    days < 1
  ) {
    return {
      valid: false,
      error: "Days elapsed must be at least 1.",
    };
  }

  if (!Number.isFinite(cycle) || cycle < 1) {
    return {
      valid: false,
      error: "Billing cycle length must be at least 1 day.",
    };
  }

  const usedUnits = round2(today - prev);
  const dailyAverage = round2(usedUnits / days);
  const cycleCompleted = days >= cycle;
  const projectedUnits = cycleCompleted ? usedUnits : round2((usedUnits / days) * cycle);

  let target = null;
  let targetDelta = null;
  let targetStatus = null;

  if (planningTarget !== "" && planningTarget !== null && planningTarget !== undefined) {
    const parsedTarget = Number(planningTarget);
    if (Number.isFinite(parsedTarget) && parsedTarget > 0) {
      target = round2(parsedTarget);
      const compareUnits = cycleCompleted ? usedUnits : projectedUnits;
      targetDelta = round2(compareUnits - target);
      if (targetDelta > 0) {
        targetStatus = "over";
      } else if (targetDelta < 0) {
        targetStatus = "under";
      } else {
        targetStatus = "on";
      }
    }
  }

  return {
    valid: true,
    error: null,
    usedUnits,
    dailyAverage,
    daysElapsed: round2(days),
    cycleDays: round2(cycle),
    cycleCompleted,
    projectedUnits,
    target,
    targetDelta,
    targetStatus,
  };
}

const MONTH_NAMES_FULL = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const MONTH_NAMES_URDU = [
  "جنوری",
  "فروری",
  "مارچ",
  "اپریل",
  "مئی",
  "جون",
  "جولائی",
  "اگست",
  "ستمبر",
  "اکتوبر",
  "نومبر",
  "دسمبر",
];

const MONTH_LOOKUP = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function normalizeYear(rawYear) {
  const num = Number(rawYear);
  if (!Number.isInteger(num)) return null;
  if (rawYear.length === 2) {
    return num >= 70 ? 1900 + num : 2000 + num;
  }
  if (num >= 1900 && num <= 2100) return num;
  return null;
}

/**
 * Parses common bill month labels (e.g. "Mar-25", "March 2025", "2025-03",
 * "03/2025", "Dec 24") into { year, monthIndex } where monthIndex is 0..11.
 * Returns null when the year or month cannot be determined unambiguously.
 */
export function parseMonthYear(label) {
  if (typeof label !== "string") return null;
  const cleaned = label.trim().toLowerCase().replace(/[,']/g, " ");
  if (!cleaned) return null;

  // Format: "Mar-25", "March 2025", "Feb/25"
  const wordFirst = cleaned.match(/^([a-z]+)[\s\-/_]+(\d{2}|\d{4})$/);
  if (wordFirst) {
    const monthIndex = MONTH_LOOKUP[wordFirst[1]];
    const year = normalizeYear(wordFirst[2]);
    if (monthIndex !== undefined && year !== null) {
      return { year, monthIndex };
    }
  }

  // Format: "2025-Mar", "25 Mar"
  const yearFirstWord = cleaned.match(/^(\d{2}|\d{4})[\s\-/_]+([a-z]+)$/);
  if (yearFirstWord) {
    const year = normalizeYear(yearFirstWord[1]);
    const monthIndex = MONTH_LOOKUP[yearFirstWord[2]];
    if (monthIndex !== undefined && year !== null) {
      return { year, monthIndex };
    }
  }

  // Format: "2025-03" or "2025/3"
  const isoMatch = cleaned.match(/^(\d{4})[\s\-/_]+(\d{1,2})$/);
  if (isoMatch) {
    const year = normalizeYear(isoMatch[1]);
    const monthNum = Number(isoMatch[2]);
    if (year !== null && monthNum >= 1 && monthNum <= 12) {
      return { year, monthIndex: monthNum - 1 };
    }
  }

  // Format: "03/2025" or "3-25"
  const numericMonthFirst = cleaned.match(/^(\d{1,2})[\s\-/_]+(\d{2}|\d{4})$/);
  if (numericMonthFirst) {
    const monthNum = Number(numericMonthFirst[1]);
    const year = normalizeYear(numericMonthFirst[2]);
    if (year !== null && monthNum >= 1 && monthNum <= 12) {
      return { year, monthIndex: monthNum - 1 };
    }
  }

  return null;
}

function getPreviousMonthYear({ year, monthIndex }) {
  if (monthIndex === 0) {
    return { year: year - 1, monthIndex: 11 };
  }
  return { year, monthIndex: monthIndex - 1 };
}

export function formatYearMonth(parsed) {
  if (!parsed) return null;
  return `${parsed.year}-${String(parsed.monthIndex + 1).padStart(2, "0")}`;
}

export function formatFullMonthYear(parsed) {
  if (!parsed) return "";
  return `${MONTH_NAMES_FULL[parsed.monthIndex]} ${parsed.year}`;
}

export function formatFullMonthYearUrdu(parsed) {
  if (!parsed) return "";
  return `${MONTH_NAMES_URDU[parsed.monthIndex]} ${parsed.year}`;
}

/**
 * Parses a month-only label (e.g. "Mar", "February", "sept") into 0..11.
 * Returns null if not a valid standalone month name/abbreviation.
 */
export function parseMonthOnly(label) {
  if (typeof label !== "string") return null;
  const cleaned = label.trim().toLowerCase().replace(/[.]/g, "");
  if (!cleaned) return null;
  const monthIndex = MONTH_LOOKUP[cleaned];
  return monthIndex !== undefined ? monthIndex : null;
}

/**
 * Normalizes a billing month string into "YYYY-MM" when parseable,
 * or returns null if ambiguous/unparseable.
 */
export function normalizeBillingMonth(label) {
  return formatYearMonth(parseMonthYear(label));
}

/**
 * Normalizes history[].month values to "YYYY-MM".
 * - Entries that already include a month and year are normalized directly.
 * - If entries have NO year, infer years by counting backwards from
 *   billingMonth ONLY when the entire history sequence matches consecutive
 *   calendar months ending at billingMonth (oldest -> newest).
 * - Never modifies or guesses units.
 */
export function normalizeHistoryMonths(billingMonth, history) {
  if (!Array.isArray(history) || history.length === 0) return [];

  const currentParsed = parseMonthYear(billingMonth);

  // First try direct YYYY-MM parsing for entries that already include a year
  const direct = history.map((entry) => {
    const parsed = parseMonthYear(entry?.month);
    return {
      ...entry,
      _parsed: parsed,
      _monthOnly: parsed ? parsed.monthIndex : parseMonthOnly(entry?.month),
    };
  });

  const allHaveYear = direct.every((item) => item._parsed !== null);
  if (allHaveYear) {
    return direct.map(({ _parsed, _monthOnly, ...rest }) => ({
      ...rest,
      month: formatYearMonth(_parsed),
    }));
  }

  // Check if we can safely infer years from billingMonth for a consecutive
  // oldest-to-newest sequence ending at billingMonth
  const allHaveMonth = direct.every((item) => item._monthOnly !== null);
  if (currentParsed && allHaveMonth) {
    const expected = [];
    let cursor = { ...currentParsed };
    for (let i = direct.length - 1; i >= 0; i--) {
      expected[i] = { ...cursor };
      cursor = getPreviousMonthYear(cursor);
    }

    const isExactConsecutiveMatch = direct.every(
      (item, idx) => item._monthOnly === expected[idx].monthIndex
    );

    if (isExactConsecutiveMatch) {
      return direct.map(({ _parsed, _monthOnly, ...rest }, idx) => ({
        ...rest,
        month: formatYearMonth(expected[idx]),
      }));
    }
  }

  // Otherwise normalize only the entries that explicitly contain a year
  return direct.map(({ _parsed, _monthOnly, ...rest }) => ({
    ...rest,
    month: _parsed ? formatYearMonth(_parsed) : rest.month,
  }));
}

/**
 * Compares confirmed current bill units against the exact calendar month
 * immediately before bill.billingMonth (e.g. Mar-25 compares with Feb-25,
 * Jan-25 compares with Dec-24). Matches by normalized YYYY-MM date, never
 * by array position. Returns null if billingMonth cannot be parsed or that
 * exact previous month is missing from history.
 */
export function compareWithPreviousMonth(bill) {
  if (!bill || bill.unitsConsumed === null || bill.unitsConsumed === undefined) {
    return null;
  }
  const history = Array.isArray(bill.history) ? bill.history : [];
  if (history.length === 0) return null;

  const currentParsed = parseMonthYear(bill.billingMonth);
  if (!currentParsed) return null;

  const prevTarget = getPreviousMonthYear(currentParsed);
  const prevTargetKey = formatYearMonth(prevTarget);
  const normalizedHistory = normalizeHistoryMonths(bill.billingMonth, history);

  let previousEntry = null;
  for (const entry of normalizedHistory) {
    if (!entry || typeof entry.units !== "number" || !Number.isFinite(entry.units)) {
      continue;
    }
    if (normalizeBillingMonth(entry.month) === prevTargetKey) {
      previousEntry = entry;
      break;
    }
  }

  if (!previousEntry) return null;

  const unitDiff = round2(bill.unitsConsumed - previousEntry.units);
  const percentChange =
    previousEntry.units > 0 ? Math.round((unitDiff / previousEntry.units) * 100) : null;

  return {
    currentMonthKey: formatYearMonth(currentParsed),
    previousMonthKey: prevTargetKey,
    currentMonth: formatFullMonthYear(currentParsed),
    currentMonthUrdu: formatFullMonthYearUrdu(currentParsed),
    previousMonth: formatFullMonthYear(prevTarget),
    previousMonthUrdu: formatFullMonthYearUrdu(prevTarget),
    previousUnits: previousEntry.units,
    currentUnits: bill.unitsConsumed,
    unitDiff,
    percentChange,
    direction: unitDiff > 0 ? "up" : unitDiff < 0 ? "down" : "same",
  };
}

/**
 * Builds a short, honest Urdu explanation from a plain template.
 * Never divides amount payable by units to invent a unit price.
 * Never claims causes as facts — only possibilities.
 */
export function buildUrduBillSummaryTemplate(bill, comparison = null) {
  const parts = [];
  const parsedCurrent = parseMonthYear(bill.billingMonth);
  const currentMonthLabel = parsedCurrent
    ? formatFullMonthYearUrdu(parsedCurrent)
    : bill.billingMonth;

  if (currentMonthLabel) {
    parts.push(`یہ بل ${currentMonthLabel} کا ہے۔`);
  }

  if (bill.unitsConsumed !== null && bill.unitsConsumed !== undefined) {
    parts.push(`اس ماہ کل ${bill.unitsConsumed} یونٹس استعمال ہوئے ہیں۔`);
  } else {
    parts.push("اس بل میں استعمال شدہ یونٹس واضح نہیں ہیں۔");
  }

  if (bill.amountDue !== null && bill.amountDue !== undefined) {
    const formattedAmount = Number(bill.amountDue).toLocaleString("en-PK");
    parts.push(`کل قابل ادائیگی رقم ${formattedAmount} روپے ہے۔`);
  }

  if (bill.dueDate) {
    parts.push(`ادائیگی کی آخری تاریخ ${bill.dueDate} ہے۔`);
  }

  if (comparison) {
    const absDiff = Math.abs(comparison.unitDiff);
    const prevLabel = comparison.previousMonthUrdu || comparison.previousMonth;
    if (comparison.direction === "up") {
      const pctText =
        comparison.percentChange !== null ? ` (تقریباً ${Math.abs(comparison.percentChange)}%)` : "";
      parts.push(
        `پچھلے مہینے (${prevLabel}: ${comparison.previousUnits} یونٹس) کے مقابلے میں اس بار ${absDiff} یونٹس زیادہ${pctText} استعمال ہوئے ہیں۔ ممکنہ وجوہات میں موسمی گرمی یا آلات کا زیادہ استعمال شامل ہو سکتا ہے۔`
      );
    } else if (comparison.direction === "down") {
      const pctText =
        comparison.percentChange !== null ? ` (تقریباً ${Math.abs(comparison.percentChange)}%)` : "";
      parts.push(
        `پچھلے مہینے (${prevLabel}: ${comparison.previousUnits} یونٹس) کے مقابلے میں اس بار ${absDiff} یونٹس کم${pctText} استعمال ہوئے ہیں۔`
      );
    } else {
      parts.push(
        `پچھلے مہینے (${prevLabel}) کے مقابلے میں اس بار یونٹس تقریباً برابر ہیں۔`
      );
    }
  } else {
    parts.push("پچھلے مہینے کے یونٹس دستیاب نہیں ہیں، اس لیے موازنہ نہیں کیا جا سکا۔");
  }

  return parts.join(" ");
}

export const APPLIANCE_PRESETS = [
  { key: "ac", name: "AC", quantity: 1, watts: 1200, hoursPerDay: 5 },
  { key: "refrigerator", name: "Refrigerator", quantity: 1, watts: 150, hoursPerDay: 10 },
  { key: "fan", name: "Fan", quantity: 2, watts: 75, hoursPerDay: 8 },
  { key: "light", name: "Light", quantity: 5, watts: 20, hoursPerDay: 6 },
  { key: "tv", name: "TV", quantity: 1, watts: 100, hoursPerDay: 4 },
  { key: "iron", name: "Iron", quantity: 1, watts: 1000, hoursPerDay: 1 },
];

export const SAMPLE_APPLIANCES = [
  { id: "sample-ac", name: "AC", quantity: 1, watts: 1200, hoursPerDay: 5 },
  { id: "sample-fridge", name: "Refrigerator", quantity: 1, watts: 150, hoursPerDay: 10 },
  { id: "sample-fans", name: "Fans", quantity: 2, watts: 75, hoursPerDay: 8 },
  { id: "sample-lights", name: "Lights", quantity: 5, watts: 20, hoursPerDay: 6 },
  { id: "sample-tv", name: "TV", quantity: 1, watts: 100, hoursPerDay: 4 },
];

/**
 * Validates a single appliance entry for estimated monthly unit calculation.
 */
export function validateApplianceInput({ name, quantity, watts, hoursPerDay }) {
  const cleanName = typeof name === "string" ? name.trim().slice(0, 40) : "";
  if (!cleanName) {
    return { valid: false, error: "Please enter an appliance name." };
  }

  const qty = Number(quantity);
  if (
    quantity === "" ||
    quantity === null ||
    quantity === undefined ||
    !Number.isFinite(qty) ||
    !Number.isInteger(qty) ||
    qty < 1
  ) {
    return { valid: false, error: "Quantity must be a whole number of at least 1." };
  }

  const power = Number(watts);
  if (
    watts === "" ||
    watts === null ||
    watts === undefined ||
    !Number.isFinite(power) ||
    power <= 0
  ) {
    return { valid: false, error: "Power rating (Watts) must be greater than 0." };
  }

  const hours = Number(hoursPerDay);
  if (
    hoursPerDay === "" ||
    hoursPerDay === null ||
    hoursPerDay === undefined ||
    !Number.isFinite(hours) ||
    hours < 0 ||
    hours > 24
  ) {
    return { valid: false, error: "Hours per day must be between 0 and 24." };
  }

  return {
    valid: true,
    error: null,
    value: {
      name: cleanName,
      quantity: qty,
      watts: round2(power),
      hoursPerDay: round2(hours),
    },
  };
}

/**
 * Estimates monthly electricity units for an appliance:
 *   monthlyUnits = (watts * quantity * hoursPerDay * 30) / 1000
 */
export function calculateApplianceMonthlyUnits({ watts, quantity, hoursPerDay }) {
  const w = Number(watts);
  const q = Number(quantity);
  const h = Number(hoursPerDay);
  if (!Number.isFinite(w) || !Number.isFinite(q) || !Number.isFinite(h)) {
    return 0;
  }
  if (w <= 0 || q <= 0 || h < 0 || h > 24) {
    return 0;
  }
  return round2((w * q * h * 30) / 1000);
}

/**
 * Ranks appliances from highest to lowest estimated monthly units,
 * calculates total estimated monthly units, and identifies the largest contributor.
 */
export function summarizeApplianceConsumption(appliances) {
  if (!Array.isArray(appliances) || appliances.length === 0) {
    return {
      items: [],
      totalMonthlyUnits: 0,
      largestContributor: null,
      insightText: null,
    };
  }

  const computed = [];
  for (let i = 0; i < appliances.length; i++) {
    const raw = appliances[i];
    if (!raw || typeof raw !== "object") continue;
    const checked = validateApplianceInput(raw);
    if (!checked.valid) continue;

    const monthlyUnits = calculateApplianceMonthlyUnits(checked.value);
    computed.push({
      id: typeof raw.id === "string" && raw.id ? raw.id : `app-${i}`,
      ...checked.value,
      monthlyUnits,
    });
  }

  computed.sort((a, b) => {
    if (b.monthlyUnits !== a.monthlyUnits) {
      return b.monthlyUnits - a.monthlyUnits;
    }
    if (b.watts !== a.watts) {
      return b.watts - a.watts;
    }
    return a.name.localeCompare(b.name);
  });

  const totalMonthlyUnits = round2(
    computed.reduce((sum, item) => sum + item.monthlyUnits, 0)
  );

  const items = computed.map((item) => ({
    ...item,
    sharePercent:
      totalMonthlyUnits > 0 ? round2((item.monthlyUnits / totalMonthlyUnits) * 100) : 0,
  }));

  const largestContributor =
    items.length > 0 && items[0].monthlyUnits > 0 ? items[0] : null;

  const insightText = largestContributor
    ? `Your ${largestContributor.name} contributes the largest share of your estimated appliance consumption.`
    : null;

  return {
    items,
    totalMonthlyUnits,
    largestContributor,
    insightText,
  };
}

export const BACKUP_APPLIANCE_DEFAULTS = [
  { key: "fan", name: "Fan", watts: 75, quantity: 2, enabled: true },
  { key: "led_light", name: "LED light", watts: 10, quantity: 3, enabled: true },
  { key: "wifi", name: "Wi-Fi", watts: 10, quantity: 1, enabled: true },
  { key: "tv", name: "TV", watts: 40, quantity: 1, enabled: false },
];

/**
 * Formats estimated backup hours into natural English & Urdu phrases,
 * e.g. "about 3 hours 47 minutes".
 */
export function formatBackupDuration(hours) {
  const totalMinutes = Math.round(hours * 60);
  if (!Number.isFinite(totalMinutes) || totalMinutes < 1) {
    return {
      text: "under 1 minute",
      hoursPart: 0,
      minutesPart: 0,
      urduDuration: "1 منٹ سے کم",
    };
  }

  const hoursPart = Math.floor(totalMinutes / 60);
  const minutesPart = totalMinutes % 60;

  let text;
  if (hoursPart > 0 && minutesPart > 0) {
    text = `about ${hoursPart} ${hoursPart === 1 ? "hour" : "hours"} ${minutesPart} ${
      minutesPart === 1 ? "minute" : "minutes"
    }`;
  } else if (hoursPart > 0) {
    text = `about ${hoursPart} ${hoursPart === 1 ? "hour" : "hours"}`;
  } else {
    text = `about ${minutesPart} ${minutesPart === 1 ? "minute" : "minutes"}`;
  }

  let urduDuration;
  if (hoursPart > 0 && minutesPart > 0) {
    urduDuration = `${hoursPart} ${hoursPart === 1 ? "گھنٹہ" : "گھنٹے"} ${minutesPart} منٹ`;
  } else if (hoursPart > 0) {
    urduDuration = `${hoursPart} ${hoursPart === 1 ? "گھنٹہ" : "گھنٹے"}`;
  } else {
    urduDuration = `${minutesPart} منٹ`;
  }

  return { text, hoursPart, minutesPart, urduDuration };
}

/**
 * Validates enabled backup appliance cards and returns total connected Watts.
 */
export function calculateBackupTotalWatts(loads) {
  if (!Array.isArray(loads)) {
    return { valid: false, error: "Invalid appliance list.", totalWatts: 0 };
  }

  let totalWatts = 0;
  for (const item of loads) {
    if (!item || !item.enabled) continue;

    const qty = Number(item.quantity);
    if (
      item.quantity === "" ||
      item.quantity === null ||
      item.quantity === undefined ||
      !Number.isFinite(qty) ||
      !Number.isInteger(qty) ||
      qty < 1
    ) {
      return {
        valid: false,
        error: `Quantity for ${item.name || "appliance"} must be at least 1.`,
        totalWatts: 0,
      };
    }

    const watts = Number(item.watts);
    if (
      item.watts === "" ||
      item.watts === null ||
      item.watts === undefined ||
      !Number.isFinite(watts) ||
      watts <= 0
    ) {
      return {
        valid: false,
        error: `Watts for ${item.name || "appliance"} must be greater than 0.`,
        totalWatts: 0,
      };
    }

    totalWatts += watts * qty;
  }

  return { valid: true, error: null, totalWatts: round2(totalWatts) };
}

/**
 * Calculates estimated battery/UPS backup runtime in plain JS:
 *   usableWh = Ah * voltage * batteries * 0.8 * 0.5
 *   hours = usableWh / totalWatts
 */
export function calculateBackupRuntime({
  ah = 150,
  voltage = 12,
  batteries = 1,
  totalWatts = 0,
}) {
  const parsedAh = Number(ah);
  if (
    ah === "" ||
    ah === null ||
    ah === undefined ||
    !Number.isFinite(parsedAh) ||
    parsedAh <= 0
  ) {
    return {
      valid: false,
      error: "Battery capacity (Ah) must be greater than 0.",
    };
  }

  const parsedVoltage = Number(voltage);
  if (parsedVoltage !== 12 && parsedVoltage !== 24) {
    return {
      valid: false,
      error: "Battery voltage must be 12 V or 24 V.",
    };
  }

  const parsedBatteries = Number(batteries);
  if (
    batteries === "" ||
    batteries === null ||
    batteries === undefined ||
    !Number.isFinite(parsedBatteries) ||
    !Number.isInteger(parsedBatteries) ||
    parsedBatteries < 1
  ) {
    return {
      valid: false,
      error: "Number of batteries must be a whole number of at least 1.",
    };
  }

  const parsedWatts = Number(totalWatts);
  if (
    totalWatts === "" ||
    totalWatts === null ||
    totalWatts === undefined ||
    !Number.isFinite(parsedWatts) ||
    parsedWatts < 0
  ) {
    return {
      valid: false,
      error: "Total load watts must be 0 or greater.",
    };
  }

  const usableWh = round2(parsedAh * parsedVoltage * parsedBatteries * 0.8 * 0.5);

  if (parsedWatts === 0) {
    return {
      valid: true,
      noLoad: true,
      error: null,
      usableWh,
      totalWatts: 0,
      hours: null,
      hoursRounded1: null,
      formatted: null,
      hoursPart: null,
      minutesPart: null,
      urduSummary: null,
    };
  }

  const rawHours = usableWh / parsedWatts;
  const hoursRounded1 = Math.round(rawHours * 10) / 10;
  const duration = formatBackupDuration(rawHours);
  const roundedWatts = round2(parsedWatts);
  const urduTimePhrase =
    duration.urduDuration === "1 منٹ سے کم"
      ? duration.urduDuration
      : `تقریباً ${duration.urduDuration}`;
  const urduSummary = `موجودہ ${roundedWatts} واٹ لوڈ پر آپ کی بیٹری ${urduTimePhrase} چلنے کا اندازہ ہے۔`;

  return {
    valid: true,
    noLoad: false,
    error: null,
    usableWh,
    totalWatts: roundedWatts,
    hours: round2(rawHours),
    hoursRounded1,
    formatted: duration.text,
    hoursPart: duration.hoursPart,
    minutesPart: duration.minutesPart,
    urduSummary,
  };
}
