export const KARACHI_AREAS = [
  "North Nazimabad",
  "Gulshan-e-Iqbal",
  "Gulistan-e-Johar",
  "Clifton",
  "DHA",
  "Saddar",
  "PECHS",
  "Bahadurabad",
  "Nazimabad",
  "Federal B Area",
  "Malir",
  "Korangi",
  "Landhi",
  "Orangi Town",
  "Shah Faisal Colony",
  "Scheme 33",
  "Defence View",
  "Tariq Road",
  "Lyari",
  "Other Karachi Area",
];

export const ISSUE_TYPES = [
  { value: "power_outage", label: "Power outage" },
  { value: "low_voltage", label: "Low voltage" },
  { value: "high_voltage", label: "High voltage" },
  { value: "frequent_interruption", label: "Frequent interruption" },
  { value: "other", label: "Other" },
];

export const ISSUE_TYPE_LABELS = Object.fromEntries(
  ISSUE_TYPES.map((item) => [item.value, item.label])
);

export const CONFIRMATION_THRESHOLD = 5;
export const MAX_DESCRIPTION_CHARS = 200;

/**
 * Computes the honest resident-reported status label from distinct
 * confirmation and restoration counts. Never stored in Firestore and
 * never implies official utility status.
 *
 * Rules:
 * - Resident-reported resolved: restored >= 3 AND restored >= confirmations / 2
 * - else Restoration reported: restored >= 1
 * - else Community-confirmed: confirmations >= 5
 * - else Active
 */
export function computeIncidentStatus(confirmationCount = 1, restorationCount = 0) {
  const confirms = Math.max(0, Number(confirmationCount) || 0);
  const restored = Math.max(0, Number(restorationCount) || 0);

  if (restored >= 3 && restored >= confirms / 2) {
    return {
      key: "resident_resolved",
      label: "Resident-reported resolved",
      badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-200",
    };
  }
  if (restored >= 1) {
    return {
      key: "restoration_reported",
      label: "Restoration reported",
      badgeClass: "bg-sky-100 text-sky-800 border-sky-200",
    };
  }
  if (confirms >= CONFIRMATION_THRESHOLD) {
    return {
      key: "community_confirmed",
      label: "Community-confirmed",
      badgeClass: "bg-amber-100 text-amber-900 border-amber-300",
    };
  }
  return {
    key: "active",
    label: "Active",
    badgeClass: "bg-rose-100 text-rose-800 border-rose-200",
  };
}

export function formatTimeAgo(dateObj) {
  if (!(dateObj instanceof Date) || Number.isNaN(dateObj.getTime())) {
    return "Just now";
  }
  const diffMs = Date.now() - dateObj.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return dateObj.toLocaleDateString("en-PK", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getDemoIncidents() {
  const now = Date.now();
  return [
    {
      id: "demo-1",
      area: "Gulshan-e-Iqbal",
      issueType: "power_outage",
      description: "No electricity in our block since morning (demo fallback).",
      createdAt: new Date(now - 95 * 60 * 1000),
      confirmationCount: 5,
      restorationCount: 0,
      hasConfirmed: false,
      hasRestored: false,
      isDemo: true,
    },
    {
      id: "demo-2",
      area: "North Nazimabad",
      issueType: "low_voltage",
      description: "Fans are running very slowly since evening (demo fallback).",
      createdAt: new Date(now - 3 * 60 * 60 * 1000),
      confirmationCount: 2,
      restorationCount: 1,
      hasConfirmed: false,
      hasRestored: false,
      isDemo: true,
    },
  ];
}
