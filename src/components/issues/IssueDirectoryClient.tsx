"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import {
  AlertOctagon,
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
} from "lucide-react";
import type {
  IssuePriorityFilter,
  IssueScope,
  IssueStatusFilter,
  IssueSummaryItem,
  IssueTypeFilter,
} from "@/lib/issues";
import type { CustomerSelectOption } from "@/lib/customers";
import {
  ISSUE_PRIORITY_OPTIONS,
  ISSUE_STATUS_OPTIONS,
  ISSUE_TYPE_OPTIONS,
} from "@/lib/validations/issue";
import {
  IssuePriorityBadge,
  IssueStatusBadge,
  IssueTypeBadge,
} from "@/components/issues/IssueBadges";
import { SearchableEmployeeSelect } from "@/components/shared/SearchableEmployeeSelect";

interface IssueDirectoryClientProps {
  role: Role;
  issues: IssueSummaryItem[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  departments: Array<{ id: string; name: string }>;
  customers: CustomerSelectOption[];
  projects: Array<{
    id: string;
    name: string;
    customerId: string | null;
    branchId: string | null;
  }>;
  employees: Array<{
    id: string;
    name: string | null;
    email: string;
    employeeId?: string | null;
    department?: string | null;
  }>;
  hasEmployeeDepartment?: boolean;
  initialScope?: IssueScope;
  initialQuery: string;
  initialType: IssueTypeFilter;
  initialPriority: IssuePriorityFilter;
  initialStatus: IssueStatusFilter;
  initialDepartmentId: string;
  initialCustomerId: string;
  initialBranchId: string;
  initialProjectId: string;
  initialAssignedToId: string;
  initialOverdueOnly?: boolean;
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}

export function IssueDirectoryClient({
  role,
  issues,
  totalCount,
  totalPages,
  currentPage,
  departments,
  customers,
  projects,
  employees,
  hasEmployeeDepartment = false,
  initialScope = "all",
  initialQuery,
  initialType,
  initialPriority,
  initialStatus,
  initialDepartmentId,
  initialCustomerId,
  initialBranchId,
  initialProjectId,
  initialAssignedToId,
  initialOverdueOnly = false,
}: IssueDirectoryClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [searchInput, setSearchInput] = useState(initialQuery);
  const basePath = role === "ADMIN" ? "/admin/issues" : "/employee/issues";
  const portalBase = role === "ADMIN" ? "/admin" : "/employee";

  const selectedCustomerObj = customers.find((c) => c.id === initialCustomerId);
  const availableBranches = selectedCustomerObj
    ? selectedCustomerObj.branches
    : customers.flatMap((c) =>
        c.branches.map((b) => ({
          ...b,
          name: `${c.name} → ${b.name}`,
        }))
      );

  const availableProjects = projects.filter((p) => {
    if (initialCustomerId !== "all" && p.customerId !== initialCustomerId) {
      return false;
    }
    if (initialBranchId !== "all" && p.branchId !== initialBranchId) {
      return false;
    }
    return true;
  });

  const updateUrl = (overrides: {
    scope?: IssueScope;
    q?: string;
    type?: IssueTypeFilter;
    priority?: IssuePriorityFilter;
    status?: IssueStatusFilter;
    departmentId?: string;
    customerId?: string;
    branchId?: string;
    projectId?: string;
    assignedToId?: string;
    overdueOnly?: boolean;
    page?: number;
  }) => {
    const next = new URLSearchParams();
    const scope = overrides.scope ?? initialScope;
    const q = overrides.q !== undefined ? overrides.q.trim() : initialQuery;
    const type = overrides.type ?? initialType;
    const priority = overrides.priority ?? initialPriority;
    const status = overrides.status ?? initialStatus;
    const departmentId = overrides.departmentId ?? initialDepartmentId;
    const customerId =
      overrides.customerId !== undefined ? overrides.customerId : initialCustomerId;
    const branchId =
      overrides.branchId !== undefined ? overrides.branchId : initialBranchId;
    const projectId = overrides.projectId ?? initialProjectId;
    const assignedToId = overrides.assignedToId ?? initialAssignedToId;
    const overdueOnly = overrides.overdueOnly ?? initialOverdueOnly;
    const page = overrides.page ?? 1;

    if (role === "EMPLOYEE" && scope !== "all") next.set("scope", scope);
    if (q) next.set("q", q);
    if (type !== "all") next.set("type", type);
    if (priority !== "all") next.set("priority", priority);
    if (status !== "all") next.set("status", status);
    if (departmentId && departmentId !== "all") {
      next.set("departmentId", departmentId);
    }
    if (customerId && customerId !== "all") next.set("customerId", customerId);
    if (branchId && branchId !== "all") next.set("branchId", branchId);
    if (projectId && projectId !== "all") next.set("projectId", projectId);
    if (assignedToId && assignedToId !== "all") {
      next.set("assignedToId", assignedToId);
    }
    if (overdueOnly) next.set("overdue", "1");
    if (page > 1) next.set("page", String(page));

    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const hasFilters =
    Boolean(initialQuery) ||
    initialType !== "all" ||
    initialPriority !== "all" ||
    initialStatus !== "all" ||
    initialDepartmentId !== "all" ||
    initialCustomerId !== "all" ||
    initialBranchId !== "all" ||
    initialProjectId !== "all" ||
    initialAssignedToId !== "all" ||
    initialOverdueOnly;

  return (
    <div className="space-y-4">
      {/* Employee Scope Tabs: All Accessible / My Tickets / Department Queue */}
      {role === "EMPLOYEE" && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => updateUrl({ scope: "all", page: 1 })}
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              initialScope === "all"
                ? "border-primary bg-primary text-white"
                : "border-border bg-white text-foreground/85 hover:bg-secondary"
            }`}
          >
            All Accessible Tickets
          </button>
          <button
            type="button"
            onClick={() => updateUrl({ scope: "mine", page: 1 })}
            className={`rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
              initialScope === "mine"
                ? "border-primary bg-primary text-white"
                : "border-border bg-white text-foreground/85 hover:bg-secondary"
            }`}
          >
            My Submitted Tickets
          </button>
          {hasEmployeeDepartment && (
            <button
              type="button"
              onClick={() => updateUrl({ scope: "department", page: 1 })}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                initialScope === "department"
                  ? "border-primary bg-primary text-white"
                  : "border-border bg-white text-foreground/85 hover:bg-secondary"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              Department Queue
            </button>
          )}
        </div>
      )}

      {/* Search & Filters */}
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
                placeholder="Search by Ticket ID (TCK-001), title, or notes..."
                aria-label="Search tickets"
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

          <div className="flex flex-wrap items-center gap-2">
            {role === "ADMIN" && (
              <button
                type="button"
                onClick={() =>
                  updateUrl({ overdueOnly: !initialOverdueOnly, page: 1 })
                }
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors ${
                  initialOverdueOnly
                    ? "border-destructive bg-destructive text-white"
                    : "border-border bg-white text-foreground/85 hover:bg-secondary"
                }`}
              >
                <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                Pending &gt; 48h / Overdue
              </button>
            )}

            <Link
              href={`${basePath}/new`}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Raise Ticket
            </Link>
          </div>
        </div>

        <div
          className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 ${
            role === "ADMIN" ? "lg:grid-cols-4 xl:grid-cols-8" : "lg:grid-cols-3 xl:grid-cols-6"
          }`}
        >
          <select
            aria-label="Filter by customer"
            value={initialCustomerId}
            onChange={(e) =>
              updateUrl({
                customerId: e.target.value,
                branchId: "all",
                projectId: "all",
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="all">All Customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.customerCode} · {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by branch"
            value={initialBranchId}
            disabled={availableBranches.length === 0}
            onChange={(e) =>
              updateUrl({
                branchId: e.target.value,
                projectId: "all",
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none disabled:opacity-55"
          >
            <option value="all">All Branches</option>
            {availableBranches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.branchCode} · {b.name}
              </option>
            ))}
          </select>

          {role === "ADMIN" && (
            <select
              aria-label="Filter by department"
              value={initialDepartmentId}
              onChange={(e) =>
                updateUrl({ departmentId: e.target.value, page: 1 })
              }
              className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
            >
              <option value="all">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          )}

          <select
            aria-label="Filter by category"
            value={initialType}
            onChange={(e) =>
              updateUrl({ type: e.target.value as IssueTypeFilter, page: 1 })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="all">All Categories</option>
            {ISSUE_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={initialPriority}
            onChange={(e) =>
              updateUrl({
                priority: e.target.value as IssuePriorityFilter,
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="all">All Priorities</option>
            {ISSUE_PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={initialStatus}
            onChange={(e) =>
              updateUrl({ status: e.target.value as IssueStatusFilter, page: 1 })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="all">All Statuses</option>
            {ISSUE_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by project"
            value={initialProjectId}
            onChange={(e) =>
              updateUrl({ projectId: e.target.value, page: 1 })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="all">All Projects</option>
            {availableProjects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          {role === "ADMIN" && (
            <SearchableEmployeeSelect
              options={employees}
              value={initialAssignedToId === "all" ? "" : initialAssignedToId}
              onChange={(next) =>
                updateUrl({ assignedToId: next || "all", page: 1 })
              }
              placeholder="All Employees"
              emptyLabel="All Employees"
            />
          )}
        </div>
      </div>

      {/* Empty State */}
      {issues.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-white px-6 py-14 text-center shadow-xs">
          <AlertOctagon className="h-8 w-8 text-accent" aria-hidden="true" />
          <h3 className="mt-3 text-base font-bold text-foreground">
            {hasFilters
              ? "No tickets match your filters"
              : "No tickets in this view"}
          </h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {hasFilters
              ? "Try adjusting your search or resetting the filters above."
              : "Raise a ticket to route work blockers, requests, or technical issues to a department."}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {hasFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  router.push(pathname);
                }}
                className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
              >
                Reset Filters
              </button>
            )}
            <Link
              href={`${basePath}/new`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Raise Ticket
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-border bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-background text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3.5">Ticket ID</th>
                    <th className="px-4 py-3.5">Title</th>
                    <th className="px-4 py-3.5">Department</th>
                    <th className="px-4 py-3.5">Category</th>
                    <th className="px-4 py-3.5">Priority</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Reporter</th>
                    <th className="px-4 py-3.5">Assigned To</th>
                    <th className="px-4 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {issues.map((issue) => (
                    <tr key={issue.id} className="hover:bg-background">
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <Link
                          href={`${basePath}/${issue.ticketKey}`}
                          className="font-mono text-xs font-bold text-accent hover:underline"
                        >
                          {issue.ticketKey}
                        </Link>
                        {issue.isPendingAttention && (
                          <span className="mt-1 block text-[10px] font-semibold text-destructive">
                            Pending &gt;48h
                          </span>
                        )}
                      </td>
                      <td className="max-w-xs px-4 py-3.5">
                        <Link
                          href={`${basePath}/${issue.ticketKey}`}
                          className="block truncate font-semibold text-foreground hover:text-accent"
                        >
                          {issue.title}
                        </Link>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-muted-foreground">
                          <span>{formatDate(issue.createdAt)}</span>
                          {issue.customer && (
                            <Link
                              href={`${portalBase}/customers/${issue.customer.id}`}
                              className="font-medium text-foreground/80 hover:text-accent"
                            >
                              {issue.customer.name}
                            </Link>
                          )}
                          {issue.customer && issue.branch && (
                            <Link
                              href={`${portalBase}/customers/${issue.customer.id}/branches/${issue.branch.id}`}
                              className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-foreground hover:text-accent"
                            >
                              {issue.branch.name}
                            </Link>
                          )}
                          {issue.project && (
                            <span className="truncate">{issue.project.name}</span>
                          )}
                          {issue.notesCount > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <MessageSquare className="h-3 w-3" />
                              {issue.notesCount}
                            </span>
                          )}
                          {issue.attachmentsCount > 0 && (
                            <span className="inline-flex items-center gap-1">
                              <Paperclip className="h-3 w-3" />
                              {issue.attachmentsCount}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className="inline-flex items-center gap-1 rounded-md border border-border bg-secondary px-2 py-0.5 text-[11px] font-semibold text-foreground">
                          {issue.department?.name ?? "Unrouted"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <IssueTypeBadge issueType={issue.issueType} />
                      </td>
                      <td className="px-4 py-3.5">
                        <IssuePriorityBadge priority={issue.priority} />
                      </td>
                      <td className="px-4 py-3.5">
                        <IssueStatusBadge status={issue.status} />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-foreground/85">
                        {issue.reportedBy.name ?? issue.reportedBy.email}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-foreground/85">
                        {issue.assignedTo
                          ? issue.assignedTo.name ?? issue.assignedTo.email
                          : "Unassigned"}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <Link
                          href={`${basePath}/${issue.ticketKey}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-xs font-semibold text-foreground/85 hover:border-accent/60 hover:bg-secondary"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          View
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {issues.map((issue) => (
              <div
                key={issue.id}
                className="rounded-2xl border border-border bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-accent">
                      {issue.ticketKey}
                    </span>
                    <Link
                      href={`${basePath}/${issue.ticketKey}`}
                      className="mt-0.5 block text-sm font-bold text-foreground"
                    >
                      {issue.title}
                    </Link>
                  </div>
                  <IssueStatusBadge status={issue.status} />
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <span className="rounded-md border border-border bg-secondary px-2 py-0.5 text-[11px] font-semibold">
                    {issue.department?.name ?? "Unrouted"}
                  </span>
                  <IssueTypeBadge issueType={issue.issueType} />
                  <IssuePriorityBadge priority={issue.priority} />
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-border pt-3 text-xs text-muted-foreground">
                  <span>{issue.reportedBy.name ?? issue.reportedBy.email}</span>
                  <Link
                    href={`${basePath}/${issue.ticketKey}`}
                    className="font-semibold text-accent"
                  >
                    Open Ticket →
                  </Link>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-2xl border border-border bg-white px-4 py-3 text-xs text-muted-foreground">
              <span>
                Page {currentPage} of {totalPages} ({totalCount} tickets)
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
        </>
      )}
    </div>
  );
}
