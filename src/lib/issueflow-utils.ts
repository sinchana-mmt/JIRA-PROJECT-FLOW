import type {
  CustomerIssuePriority,
  CustomerIssueStatus,
  SharePermission,
} from "@prisma/client";

export const CUSTOMER_ISSUE_STATUSES: CustomerIssueStatus[] = [
  "OPEN",
  "PENDING",
  "IN_PROGRESS",
  "CLOSED",
];

export const CUSTOMER_ISSUE_PRIORITIES: CustomerIssuePriority[] = [
  "P1",
  "P2",
  "P3",
  "P4",
];

export const CUSTOMER_ISSUE_STATUS_META: Record<
  CustomerIssueStatus,
  { label: string; badgeClass: string; dotClass: string }
> = {
  OPEN: {
    label: "Open",
    badgeClass: "border-warning/45 bg-warning/15 text-foreground",
    dotClass: "bg-warning",
  },
  PENDING: {
    label: "Pending",
    badgeClass: "border-accent/45 bg-secondary text-foreground",
    dotClass: "bg-accent",
  },
  IN_PROGRESS: {
    label: "In Progress",
    badgeClass: "border-primary/30 bg-primary/10 text-foreground",
    dotClass: "bg-primary",
  },
  CLOSED: {
    label: "Closed",
    badgeClass: "border-success/40 bg-success/15 text-success",
    dotClass: "bg-success",
  },
};

export const CUSTOMER_ISSUE_PRIORITY_META: Record<
  CustomerIssuePriority,
  { label: string; shortLabel: string; badgeClass: string }
> = {
  P1: {
    label: "P1 — Critical",
    shortLabel: "P1",
    badgeClass: "border-destructive/45 bg-destructive text-white",
  },
  P2: {
    label: "P2 — High",
    shortLabel: "P2",
    badgeClass: "border-warning/45 bg-warning/18 text-foreground",
  },
  P3: {
    label: "P3 — Medium",
    shortLabel: "P3",
    badgeClass: "border-accent/40 bg-secondary text-foreground",
  },
  P4: {
    label: "P4 — Low",
    shortLabel: "P4",
    badgeClass: "border-border bg-background text-muted-foreground",
  },
};

export const SHARE_PERMISSION_LABELS: Record<SharePermission, string> = {
  READ: "Read Only",
  COMMENT: "Read + Comment",
  UPLOAD: "Read + Comment + Upload",
};

export const SHARE_PERMISSION_RANK: Record<SharePermission, number> = {
  READ: 1,
  COMMENT: 2,
  UPLOAD: 3,
};

export function sharePermissionAllows(
  granted: SharePermission,
  required: SharePermission
): boolean {
  return SHARE_PERMISSION_RANK[granted] >= SHARE_PERMISSION_RANK[required];
}

export function deriveFallbackIssueKey(
  customerCode: string,
  customerName?: string
): string {
  const fromName = (customerName ?? "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
  const fromCode = customerCode.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const candidate = fromName.length >= 2 ? fromName : fromCode;
  return candidate.slice(0, 10) || "CUST";
}

export function formatCustomerIssueKey(
  issueKey: string | null | undefined,
  number: number,
  customerCode?: string
): string {
  const prefix = (issueKey?.trim() || customerCode?.replace(/[^A-Za-z0-9]/g, "") || "ISS").toUpperCase();
  return `${prefix}-${String(number).padStart(4, "0")}`;
}

export function parseCustomerIssueKey(
  raw: string
): { prefix?: string; number: number } | null {
  const trimmed = raw.trim().toUpperCase();
  const full = trimmed.match(/^([A-Z0-9]{2,10})-(\d+)$/);
  if (full) {
    const num = Number.parseInt(full[2], 10);
    if (Number.isFinite(num) && num > 0) {
      return { prefix: full[1], number: num };
    }
  }
  const bare = trimmed.match(/^#?(\d+)$/);
  if (bare) {
    const num = Number.parseInt(bare[1], 10);
    if (Number.isFinite(num) && num > 0) {
      return { number: num };
    }
  }
  return null;
}

export function formatDateInTimeZone(
  value: Date | string | null | undefined,
  timeZone = "Asia/Kolkata",
  includeTime = false
): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "short",
      day: "numeric",
      ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      ...(includeTime ? { hour: "2-digit", minute: "2-digit" } : {}),
    }).format(date);
  }
}

export function toLocalDateTimeInput(
  value: Date | string | null | undefined,
  timeZone = "Asia/Kolkata"
): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).formatToParts(date);
    const get = (type: string) =>
      parts.find((p) => p.type === type)?.value ?? "00";
    const hh = get("hour") === "24" ? "00" : get("hour");
    return `${get("year")}-${get("month")}-${get("day")}T${hh}:${get("minute")}`;
  } catch {
    return date.toISOString().slice(0, 16);
  }
}

export function escapeCsvCell(value: unknown): string {
  const str = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
