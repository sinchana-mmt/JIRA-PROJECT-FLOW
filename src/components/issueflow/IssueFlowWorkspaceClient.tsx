"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type {
  CustomerIssuePriority,
  CustomerIssueStatus,
  Role,
} from "@prisma/client";
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Globe,
  Loader2,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
  Upload,
  X,
} from "lucide-react";
import type { CustomerIssueSummary } from "@/lib/issueflow";
import {
  CUSTOMER_ISSUE_PRIORITIES,
  CUSTOMER_ISSUE_PRIORITY_META,
  CUSTOMER_ISSUE_STATUSES,
  CUSTOMER_ISSUE_STATUS_META,
  formatDateInTimeZone,
} from "@/lib/issueflow-utils";
import { createCustomerIssueAction } from "@/app/actions/issueflow";
import {
  CustomerIssuePriorityBadge,
  CustomerIssueStatusBadge,
} from "@/components/issueflow/IssueFlowBadges";

interface CustomerOption {
  id: string;
  name: string;
  customerCode: string;
  issueKey: string | null;
  branches: Array<{ id: string; branchCode: string; name: string }>;
}

interface UserOption {
  id: string;
  name: string | null;
  email: string;
  role: Role;
}

interface IssueFlowWorkspaceClientProps {
  role: Role;
  timeZone: string;
  issues: CustomerIssueSummary[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  stats: {
    total: number;
    open: number;
    pending: number;
    inProgress: number;
    closed: number;
    openByPriority: Record<CustomerIssuePriority, number>;
  };
  customers: CustomerOption[];
  employees: UserOption[];
  initialFilters: {
    q: string;
    customerId: string;
    branchId: string;
    status: string;
    priority: string;
    assigneeId: string;
    archived: "active" | "archived" | "all";
  };
}

export function IssueFlowWorkspaceClient({
  role,
  timeZone,
  issues,
  totalCount,
  totalPages,
  currentPage,
  stats,
  customers,
  employees,
  initialFilters,
}: IssueFlowWorkspaceClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isAdmin = role === "ADMIN";
  const basePath = isAdmin ? "/admin/issueflow" : "/employee/issueflow";
  const customerBase = isAdmin ? "/admin/customers" : "/employee/customers";

  const [searchInput, setSearchInput] = useState(initialFilters.q);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  // Create issue modal state
  const [newCustomerId, setNewCustomerId] = useState(
    initialFilters.customerId !== "all"
      ? initialFilters.customerId
      : customers[0]?.id ?? ""
  );
  const [newBranchId, setNewBranchId] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPriority, setNewPriority] = useState<CustomerIssuePriority>("P3");
  const [newStatus, setNewStatus] = useState<CustomerIssueStatus>("OPEN");
  const [newAssigneeId, setNewAssigneeId] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);

  // Excel import modal state
  const [importCustomerId, setImportCustomerId] = useState(
    initialFilters.customerId !== "all"
      ? initialFilters.customerId
      : customers[0]?.id ?? ""
  );
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<
    Array<{
      rowNumber: number;
      projectedKey: string;
      title: string;
      status: string;
      priority: string;
      branchMatched: string;
      warnings: string[];
    }>
  >([]);
  const [importPreviewCount, setImportPreviewCount] = useState(0);

  const selectedCustomerObj = customers.find(
    (c) => c.id === initialFilters.customerId
  );
  const availableFilterBranches = selectedCustomerObj
    ? selectedCustomerObj.branches
    : [];

  const newCustomerObj = customers.find((c) => c.id === newCustomerId);
  const newCustomerBranches = newCustomerObj ? newCustomerObj.branches : [];

  const updateUrl = (overrides: Partial<typeof initialFilters> & { page?: number }) => {
    const next = new URLSearchParams();
    const q = overrides.q !== undefined ? overrides.q.trim() : initialFilters.q;
    const customerId = overrides.customerId ?? initialFilters.customerId;
    const branchId = overrides.branchId ?? initialFilters.branchId;
    const status = overrides.status ?? initialFilters.status;
    const priority = overrides.priority ?? initialFilters.priority;
    const assigneeId = overrides.assigneeId ?? initialFilters.assigneeId;
    const archived = overrides.archived ?? initialFilters.archived;
    const page = overrides.page ?? 1;

    if (q) next.set("q", q);
    if (customerId !== "all") next.set("customerId", customerId);
    if (branchId !== "all") next.set("branchId", branchId);
    if (status !== "all") next.set("status", status);
    if (priority !== "all") next.set("priority", priority);
    if (assigneeId !== "all") next.set("assigneeId", assigneeId);
    if (archived !== "active") next.set("archived", archived);
    if (page > 1) next.set("page", String(page));

    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === issues.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(issues.map((i) => i.id));
    }
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const buildExportHref = (format: "csv" | "json" | "xlsx") => {
    const sp = new URLSearchParams();
    sp.set("format", format);
    if (selectedIds.length > 0) {
      sp.set("ids", selectedIds.join(","));
    } else {
      if (initialFilters.q) sp.set("q", initialFilters.q);
      if (initialFilters.customerId !== "all") {
        sp.set("customerId", initialFilters.customerId);
      }
      if (initialFilters.branchId !== "all") {
        sp.set("branchId", initialFilters.branchId);
      }
      if (initialFilters.status !== "all") sp.set("status", initialFilters.status);
      if (initialFilters.priority !== "all") {
        sp.set("priority", initialFilters.priority);
      }
      if (initialFilters.assigneeId !== "all") {
        sp.set("assigneeId", initialFilters.assigneeId);
      }
      if (initialFilters.archived !== "active") {
        sp.set("archived", initialFilters.archived);
      }
    }
    return `/api/issueflow/export?${sp.toString()}`;
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCreateError(null);
    startTransition(async () => {
      const res = await createCustomerIssueAction({
        customerId: newCustomerId,
        branchId: newBranchId || null,
        title: newTitle,
        description: newDescription || null,
        priority: newPriority,
        status: newStatus,
        assigneeId: newAssigneeId || null,
        dueDate: newDueDate || null,
      });
      if (!res.success || !res.issueId) {
        setCreateError(res.error ?? "Unable to create customer issue.");
        return;
      }
      setCreateOpen(false);
      setNewTitle("");
      setNewDescription("");
      setNewDueDate("");
      router.push(`${basePath}/${res.issueId}`);
      router.refresh();
    });
  };

  const runExcelImport = async (dryRun: boolean) => {
    if (!importFile || !importCustomerId) return;
    setImportBusy(true);
    setImportError(null);
    setImportSuccess(null);
    try {
      const fd = new FormData();
      fd.set("customerId", importCustomerId);
      fd.set("dryRun", dryRun ? "true" : "false");
      fd.set("file", importFile);
      const res = await fetch("/api/issueflow/import", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as {
        ok?: boolean;
        error?: string;
        count?: number;
        preview?: typeof importPreview;
      };
      if (!res.ok || !json.ok) {
        setImportError(json.error ?? "Excel import failed.");
        return;
      }
      if (dryRun) {
        setImportPreview(json.preview ?? []);
        setImportPreviewCount(json.count ?? 0);
      } else {
        setImportSuccess(`Imported ${json.count ?? 0} customer issues.`);
        setImportPreview([]);
        setImportPreviewCount(0);
        setImportFile(null);
        router.refresh();
      }
    } catch {
      setImportError("Network error during Excel import.");
    } finally {
      setImportBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-accent" aria-hidden="true" />
            <h2 className="text-xl font-bold tracking-tight text-foreground">
              IssueFlow — Customer Issue Tracker
            </h2>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            Unified Jira-style customer issue tracking linked to your ProjectFlow
            customers, branches, team members, and customer share portals.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => {
                  setImportOpen(true);
                  setImportError(null);
                  setImportSuccess(null);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground hover:border-accent/60 hover:bg-secondary"
              >
                <FileSpreadsheet className="h-4 w-4 text-accent" aria-hidden="true" />
                Excel Import
              </button>

              <div className="inline-flex rounded-xl border border-border bg-white p-0.5">
                <a
                  href={buildExportHref("csv")}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-foreground/85 hover:bg-secondary"
                >
                  <Download className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  CSV
                </a>
                <a
                  href={buildExportHref("xlsx")}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-foreground/85 hover:bg-secondary"
                >
                  XLSX
                </a>
                <a
                  href={buildExportHref("json")}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-foreground/85 hover:bg-secondary"
                >
                  JSON
                </a>
              </div>
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setCreateOpen(true);
              setCreateError(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:opacity-95"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Customer Issue
          </button>
        </div>
      </div>

      {/* KPI Strip (Single-Line Clickable Filters) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <button
          type="button"
          onClick={() => updateUrl({ status: "all", priority: "all", page: 1 })}
          className={`rounded-2xl border bg-white p-4 text-left shadow-xs transition-colors hover:border-accent/70 cursor-pointer ${
            initialFilters.status === "all" && initialFilters.priority === "all"
              ? "border-accent/70 ring-1 ring-accent/30"
              : "border-border"
          }`}
        >
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Total Issues
          </p>
          <p className="mt-1 text-2xl font-extrabold text-foreground">{stats.total}</p>
        </button>
        <button
          type="button"
          onClick={() =>
            updateUrl({
              status: initialFilters.status === "OPEN" ? "all" : "OPEN",
              page: 1,
            })
          }
          className={`rounded-2xl border bg-white p-4 text-left shadow-xs transition-colors hover:border-warning/70 cursor-pointer ${
            initialFilters.status === "OPEN"
              ? "border-warning ring-1 ring-warning/40"
              : "border-border"
          }`}
        >
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Open
          </p>
          <p className="mt-1 text-2xl font-extrabold text-warning">{stats.open}</p>
        </button>
        <button
          type="button"
          onClick={() =>
            updateUrl({
              status: initialFilters.status === "PENDING" ? "all" : "PENDING",
              page: 1,
            })
          }
          className={`rounded-2xl border bg-white p-4 text-left shadow-xs transition-colors hover:border-accent/70 cursor-pointer ${
            initialFilters.status === "PENDING"
              ? "border-accent ring-1 ring-accent/40"
              : "border-border"
          }`}
        >
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Pending
          </p>
          <p className="mt-1 text-2xl font-extrabold text-foreground">{stats.pending}</p>
        </button>
        <button
          type="button"
          onClick={() =>
            updateUrl({
              status:
                initialFilters.status === "IN_PROGRESS" ? "all" : "IN_PROGRESS",
              page: 1,
            })
          }
          className={`rounded-2xl border bg-white p-4 text-left shadow-xs transition-colors hover:border-primary/70 cursor-pointer ${
            initialFilters.status === "IN_PROGRESS"
              ? "border-primary ring-1 ring-primary/30"
              : "border-border"
          }`}
        >
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            In Progress
          </p>
          <p className="mt-1 text-2xl font-extrabold text-primary">{stats.inProgress}</p>
        </button>
        <button
          type="button"
          onClick={() =>
            updateUrl({
              status: initialFilters.status === "CLOSED" ? "all" : "CLOSED",
              page: 1,
            })
          }
          className={`rounded-2xl border bg-white p-4 text-left shadow-xs transition-colors hover:border-success/70 cursor-pointer ${
            initialFilters.status === "CLOSED"
              ? "border-success ring-1 ring-success/40"
              : "border-border"
          }`}
        >
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Closed
          </p>
          <p className="mt-1 text-2xl font-extrabold text-success">{stats.closed}</p>
        </button>
        <div className="rounded-2xl border border-border bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold uppercase text-muted-foreground">
            Open Priority Mix
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-mono font-bold">
            {(["P1", "P2", "P3", "P4"] as const).map((prio) => (
              <button
                key={prio}
                type="button"
                onClick={() =>
                  updateUrl({
                    priority: initialFilters.priority === prio ? "all" : prio,
                    page: 1,
                  })
                }
                className={`rounded px-1.5 py-0.5 transition-opacity hover:opacity-80 cursor-pointer ${
                  prio === "P1"
                    ? "bg-destructive/15 text-destructive"
                    : prio === "P2"
                      ? "bg-warning/20 text-foreground"
                      : prio === "P3"
                        ? "bg-secondary text-foreground"
                        : "bg-background text-muted-foreground"
                } ${initialFilters.priority === prio ? "ring-1 ring-foreground" : ""}`}
              >
                {prio}:{stats.openByPriority[prio]}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="space-y-3 rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateUrl({ q: searchInput, page: 1 });
            }}
            className="flex flex-1 gap-2 max-w-md"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by key (ACME-0001), title, customer, branch..."
                className="w-full rounded-xl border border-border bg-background py-2 pr-3 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
            >
              Search
            </button>
          </form>

          {selectedIds.length > 0 && isAdmin && (
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-foreground">
                {selectedIds.length} selected for export
              </span>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="font-semibold text-muted-foreground hover:text-foreground"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
          <select
            aria-label="Filter by customer"
            value={initialFilters.customerId}
            onChange={(e) =>
              updateUrl({
                customerId: e.target.value,
                branchId: "all",
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85"
          >
            <option value="all">All Customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.issueKey ?? c.customerCode})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by branch"
            value={initialFilters.branchId}
            disabled={initialFilters.customerId === "all"}
            onChange={(e) => updateUrl({ branchId: e.target.value, page: 1 })}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 disabled:opacity-55"
          >
            <option value="all">All Branches</option>
            <option value="none">No Branch</option>
            {availableFilterBranches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.branchCode} · {b.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={initialFilters.status}
            onChange={(e) => updateUrl({ status: e.target.value, page: 1 })}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85"
          >
            <option value="all">All Statuses</option>
            {CUSTOMER_ISSUE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {CUSTOMER_ISSUE_STATUS_META[s].label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={initialFilters.priority}
            onChange={(e) => updateUrl({ priority: e.target.value, page: 1 })}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85"
          >
            <option value="all">All Priorities</option>
            {CUSTOMER_ISSUE_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {CUSTOMER_ISSUE_PRIORITY_META[p].label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by assignee"
            value={initialFilters.assigneeId}
            onChange={(e) => updateUrl({ assigneeId: e.target.value, page: 1 })}
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85"
          >
            <option value="all">All Assignees</option>
            <option value="unassigned">Unassigned</option>
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.name ?? emp.email}
              </option>
            ))}
          </select>

          {isAdmin && (
            <select
              aria-label="Filter archived state"
              value={initialFilters.archived}
              onChange={(e) =>
                updateUrl({
                  archived: e.target.value as "active" | "archived" | "all",
                  page: 1,
                })
              }
              className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85"
            >
              <option value="active">Active Issues</option>
              <option value="archived">Archived Only</option>
              <option value="all">All (Active + Archived)</option>
            </select>
          )}
        </div>
      </div>

      {/* Issues Table */}
      {issues.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-white px-6 py-14 text-center shadow-xs">
          <Globe className="h-8 w-8 text-accent" aria-hidden="true" />
          <h3 className="mt-3 text-base font-bold text-foreground">
            No customer issues found
          </h3>
          <p className="mt-1 max-w-md text-xs text-muted-foreground">
            Log a customer issue linked to any ProjectFlow Customer &amp; Branch,
            or import rows from an Excel sheet.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Customer Issue
          </button>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-background text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  {isAdmin && (
                    <th className="w-10 px-4 py-3.5">
                      <input
                        type="checkbox"
                        checked={
                          issues.length > 0 &&
                          selectedIds.length === issues.length
                        }
                        onChange={toggleSelectAll}
                        aria-label="Select all issues on page"
                        className="h-4 w-4 rounded border-border"
                      />
                    </th>
                  )}
                  <th className="px-4 py-3.5">Key</th>
                  <th className="px-4 py-3.5">Issue</th>
                  <th className="px-4 py-3.5">Customer / Branch</th>
                  <th className="px-4 py-3.5">Priority</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Assignee</th>
                  <th className="px-4 py-3.5">Reported</th>
                  <th className="px-4 py-3.5 text-right">Open</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {issues.map((issue) => (
                  <tr key={issue.id} className="hover:bg-background/60">
                    {isAdmin && (
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(issue.id)}
                          onChange={() => toggleSelectOne(issue.id)}
                          aria-label={`Select ${issue.key}`}
                          className="h-4 w-4 rounded border-border"
                        />
                      </td>
                    )}
                    <td className="whitespace-nowrap px-4 py-3.5">
                      <Link
                        href={`${basePath}/${issue.id}`}
                        className="font-mono text-xs font-bold text-accent hover:underline"
                      >
                        {issue.key}
                      </Link>
                      {issue.archivedAt && (
                        <span className="mt-0.5 block text-[10px] font-semibold text-muted-foreground">
                          Archived
                        </span>
                      )}
                    </td>
                    <td className="max-w-sm px-4 py-3.5">
                      <Link
                        href={`${basePath}/${issue.id}`}
                        className="block truncate font-semibold text-foreground hover:text-accent"
                      >
                        {issue.title}
                      </Link>
                      <div className="mt-1 flex items-center gap-3 text-[11px] text-muted-foreground">
                        <span>By {issue.reporterName}</span>
                        {issue.commentsCount > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <MessageSquare className="h-3 w-3" aria-hidden="true" />
                            {issue.commentsCount}
                          </span>
                        )}
                        {issue.attachmentsCount > 0 && (
                          <span className="inline-flex items-center gap-1">
                            <Paperclip className="h-3 w-3" aria-hidden="true" />
                            {issue.attachmentsCount}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <Link
                        href={`${customerBase}/${issue.customer.id}`}
                        className="font-semibold text-foreground hover:text-accent hover:underline"
                      >
                        {issue.customer.name}
                      </Link>
                      {issue.branch && (
                        <span className="mt-0.5 block text-[11px] text-muted-foreground">
                          {issue.branch.branchCode} · {issue.branch.name}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <CustomerIssuePriorityBadge priority={issue.priority} />
                    </td>
                    <td className="px-4 py-3.5">
                      <CustomerIssueStatusBadge status={issue.status} />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-foreground/85">
                      {issue.assignee
                        ? issue.assignee.name ?? issue.assignee.email
                        : "Unassigned"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-xs text-muted-foreground">
                      {formatDateInTimeZone(issue.reportedAt, timeZone)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        href={`${basePath}/${issue.id}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-foreground/85 hover:border-accent/60 hover:bg-secondary"
                      >
                        View
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-2xl border border-border bg-white px-4 py-3 text-xs text-muted-foreground">
          <span>
            Page {currentPage} of {totalPages} ({totalCount} issues)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => updateUrl({ page: currentPage - 1 })}
              className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-3 py-1.5 font-semibold disabled:opacity-45"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Previous
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => updateUrl({ page: currentPage + 1 })}
              className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-3 py-1.5 font-semibold disabled:opacity-45"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Create Customer Issue Modal */}
      {createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Create Customer Issue"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-primary/50 backdrop-blur-xs"
            onClick={() => setCreateOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-border bg-white p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-bold text-foreground">
                Create Customer Issue
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1 text-muted-foreground hover:bg-secondary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              {createError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 rounded-xl border border-destructive/35 bg-destructive/10 p-3 text-xs text-destructive"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{createError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Customer Company *
                  </label>
                  <select
                    required
                    value={newCustomerId}
                    onChange={(e) => {
                      setNewCustomerId(e.target.value);
                      setNewBranchId("");
                    }}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground"
                  >
                    <option value="">Select customer...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.issueKey ?? c.customerCode})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Branch (optional)
                  </label>
                  <select
                    value={newBranchId}
                    disabled={newCustomerBranches.length === 0}
                    onChange={(e) => setNewBranchId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground disabled:opacity-55"
                  >
                    <option value="">No specific branch</option>
                    {newCustomerBranches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.branchCode} · {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground">
                  Issue Title *
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Short summary of the customer issue..."
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm text-foreground"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-foreground">
                  Description (visible on customer share link)
                </label>
                <textarea
                  rows={4}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Customer-visible description and context..."
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Priority
                  </label>
                  <select
                    value={newPriority}
                    onChange={(e) =>
                      setNewPriority(e.target.value as CustomerIssuePriority)
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground"
                  >
                    {CUSTOMER_ISSUE_PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {CUSTOMER_ISSUE_PRIORITY_META[p].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Initial Status
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) =>
                      setNewStatus(e.target.value as CustomerIssueStatus)
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground"
                  >
                    {CUSTOMER_ISSUE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {CUSTOMER_ISSUE_STATUS_META[s].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Assign To
                  </label>
                  <select
                    value={newAssigneeId}
                    onChange={(e) => setNewAssigneeId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground"
                  >
                    <option value="">Unassigned</option>
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name ?? emp.email}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-foreground">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                >
                  {isPending && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  )}
                  Create Issue
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Excel Import Modal (Admin only) */}
      {importOpen && isAdmin && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Excel Issue Import"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-primary/50 backdrop-blur-xs"
            onClick={() => setImportOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-border bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-base font-bold text-foreground">
                  Import Issues from Excel (.xlsx)
                </h3>
                <p className="text-xs text-muted-foreground">
                  Preview rows first before importing into the unified database.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                aria-label="Close import modal"
                className="rounded-lg p-1 text-muted-foreground hover:bg-secondary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background p-3 text-xs">
              <span>Need the standard IssueFlow Excel columns?</span>
              <a
                href="/api/issueflow/import-template"
                className="inline-flex items-center gap-1 font-semibold text-accent hover:underline"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download Template (.xlsx)
              </a>
            </div>

            {importError && (
              <div className="flex items-center gap-2 rounded-xl border border-destructive/35 bg-destructive/10 p-3 text-xs text-destructive">
                <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{importError}</span>
              </div>
            )}

            {importSuccess && (
              <div className="flex items-center gap-2 rounded-xl border border-success/35 bg-success/10 p-3 text-xs text-success">
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{importSuccess}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-foreground">
                  Target Customer *
                </label>
                <select
                  value={importCustomerId}
                  onChange={(e) => {
                    setImportCustomerId(e.target.value);
                    setImportPreview([]);
                  }}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-foreground">
                  Excel File (.xlsx, max 5 MB) *
                </label>
                <input
                  type="file"
                  accept=".xlsx"
                  onChange={(e) => {
                    setImportFile(e.target.files?.[0] ?? null);
                    setImportPreview([]);
                  }}
                  className="mt-1 w-full rounded-xl border border-border bg-background px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            {importPreview.length > 0 && (
              <div className="rounded-xl border border-border bg-background p-3 space-y-2">
                <p className="text-xs font-bold text-foreground">
                  Preview ({importPreviewCount} issues detected; showing up to 25):
                </p>
                <div className="max-h-52 overflow-y-auto text-xs">
                  <table className="w-full text-left">
                    <thead className="text-[11px] uppercase text-muted-foreground">
                      <tr>
                        <th className="py-1 pr-2">Key</th>
                        <th className="py-1 pr-2">Title</th>
                        <th className="py-1 pr-2">Status</th>
                        <th className="py-1 pr-2">Branch</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {importPreview.map((row) => (
                        <tr key={row.rowNumber}>
                          <td className="py-1 pr-2 font-mono font-semibold text-accent">
                            {row.projectedKey}
                          </td>
                          <td className="py-1 pr-2">{row.title}</td>
                          <td className="py-1 pr-2">{row.status}</td>
                          <td className="py-1 pr-2">{row.branchMatched}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-border pt-3">
              <button
                type="button"
                disabled={importBusy || !importFile || !importCustomerId}
                onClick={() => runExcelImport(true)}
                className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground disabled:opacity-50"
              >
                {importBusy ? "Checking..." : "Preview Import"}
              </button>
              <button
                type="button"
                disabled={importBusy || importPreview.length === 0}
                onClick={() => runExcelImport(false)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Confirm Import ({importPreviewCount})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
