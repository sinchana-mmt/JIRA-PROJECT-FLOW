"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import {
  Bug,
  ChevronLeft,
  ChevronRight,
  Eye,
  MessageSquare,
  Paperclip,
  Plus,
  Search,
} from "lucide-react";
import type {
  BugPriorityFilter,
  BugStatusFilter,
  BugSummaryItem,
} from "@/lib/bugs";
import type { CustomerSelectOption } from "@/lib/customers";
import {
  BUG_PRIORITY_OPTIONS,
  BUG_STATUS_OPTIONS,
} from "@/lib/validations/bug";
import {
  BugStatusBadge,
  IssuePriorityBadge,
} from "@/components/issues/IssueBadges";
import { SearchableProjectSelect } from "@/components/shared/SearchableProjectSelect";

interface BugDirectoryClientProps {
  role: Role;
  bugs: BugSummaryItem[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  customers: CustomerSelectOption[];
  projects: Array<{
    id: string;
    name: string;
    customerId: string | null;
    branchId: string | null;
  }>;
  initialQuery: string;
  initialCustomerId: string;
  initialBranchId: string;
  initialProjectId: string;
  initialPriority: BugPriorityFilter;
  initialStatus: BugStatusFilter;
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}

export function BugDirectoryClient({
  role,
  bugs,
  totalCount,
  totalPages,
  currentPage,
  customers,
  projects,
  initialQuery,
  initialCustomerId,
  initialBranchId,
  initialProjectId,
  initialPriority,
  initialStatus,
}: BugDirectoryClientProps) {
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
    q?: string;
    customerId?: string;
    branchId?: string;
    projectId?: string;
    priority?: BugPriorityFilter;
    status?: BugStatusFilter;
    page?: number;
  }) => {
    const next = new URLSearchParams();
    next.set("view", "bugs");

    const q = overrides.q !== undefined ? overrides.q.trim() : initialQuery;
    const customerId =
      overrides.customerId !== undefined ? overrides.customerId : initialCustomerId;
    const branchId =
      overrides.branchId !== undefined ? overrides.branchId : initialBranchId;
    const projectId = overrides.projectId ?? initialProjectId;
    const priority = overrides.priority ?? initialPriority;
    const status = overrides.status ?? initialStatus;
    const page = overrides.page ?? 1;

    if (q) next.set("q", q);
    if (customerId && customerId !== "all") next.set("customerId", customerId);
    if (branchId && branchId !== "all") next.set("branchId", branchId);
    if (projectId && projectId !== "all") next.set("projectId", projectId);
    if (priority !== "all") next.set("priority", priority);
    if (status !== "all") next.set("status", status);
    if (page > 1) next.set("page", String(page));

    router.push(`${pathname}?${next.toString()}`);
  };

  const hasFilters =
    Boolean(initialQuery) ||
    initialCustomerId !== "all" ||
    initialBranchId !== "all" ||
    initialProjectId !== "all" ||
    initialPriority !== "all" ||
    initialStatus !== "all";

  return (
    <div className="space-y-4">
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
                placeholder="Search bugs by BUG-ID, title, or steps..."
                aria-label="Search bugs"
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

          <Link
            href={`${basePath}/new?view=bugs`}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Report Bug
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
          <select
            aria-label="Filter bugs by customer"
            value={initialCustomerId}
            onChange={(e) =>
              updateUrl({
                customerId: e.target.value,
                branchId: "all",
                projectId: "all",
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-white px-3 py-2 text-xs font-medium text-foreground focus:border-accent focus:outline-none"
          >
            <option value="all">All Customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.customerCode} · {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter bugs by branch"
            value={initialBranchId}
            disabled={availableBranches.length === 0}
            onChange={(e) =>
              updateUrl({
                branchId: e.target.value,
                projectId: "all",
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-white px-3 py-2 text-xs font-medium text-foreground focus:border-accent focus:outline-none disabled:opacity-55"
          >
            <option value="all">All Branches</option>
            {availableBranches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.branchCode} · {b.name}
              </option>
            ))}
          </select>

          <SearchableProjectSelect
            id="bug-filter-project"
            options={availableProjects}
            value={initialProjectId === "all" ? "" : initialProjectId}
            onChange={(val) => updateUrl({ projectId: val || "all", page: 1 })}
            placeholder="Filter by project..."
            emptyLabel="All Projects"
          />

          <select
            aria-label="Filter bugs by priority"
            value={initialPriority}
            onChange={(e) =>
              updateUrl({
                priority: e.target.value as BugPriorityFilter,
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-white px-3 py-2 text-xs font-medium text-foreground focus:border-accent focus:outline-none"
          >
            <option value="all">All Priorities</option>
            {BUG_PRIORITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter bugs by status"
            value={initialStatus}
            onChange={(e) =>
              updateUrl({
                status: e.target.value as BugStatusFilter,
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-white px-3 py-2 text-xs font-medium text-foreground focus:border-accent focus:outline-none"
          >
            <option value="all">All Statuses</option>
            {BUG_STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {hasFilters && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-muted-foreground">
              Showing {totalCount} matching bug{totalCount === 1 ? "" : "s"}
            </span>
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                router.push(`${pathname}?view=bugs`);
              }}
              className="font-semibold text-accent hover:underline"
            >
              Reset Filters
            </button>
          </div>
        )}
      </div>

      {/* Bug Table */}
      <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-border text-left">
            <thead className="bg-background text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-4 py-3.5">Bug ID</th>
                <th className="px-4 py-3.5">Bug &amp; Linked Story</th>
                <th className="px-4 py-3.5">Project</th>
                <th className="px-4 py-3.5">Assignee</th>
                <th className="px-4 py-3.5">Reviewer</th>
                <th className="px-4 py-3.5">Progress</th>
                <th className="px-4 py-3.5">Priority</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5">Reported</th>
                <th className="px-4 py-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-xs">
              {bugs.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-6 py-12 text-center">
                    <Bug
                      className="mx-auto h-7 w-7 text-muted-foreground/60"
                      aria-hidden="true"
                    />
                    <p className="mt-2 text-sm font-semibold text-foreground">
                      No project bugs found
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {hasFilters
                        ? "Try adjusting your bug search or filters."
                        : "Report a bug to start collaborative tracking and peer review."}
                    </p>
                  </td>
                </tr>
              ) : (
                bugs.map((bug) => (
                  <tr key={bug.id} className="hover:bg-background/60">
                    <td className="px-4 py-3.5">
                      <Link
                        href={`${basePath}/${bug.bugKey}`}
                        className="rounded-md border border-accent/45 bg-secondary px-2 py-0.5 font-mono text-[11px] font-bold text-foreground hover:border-accent"
                      >
                        {bug.bugKey}
                      </Link>
                    </td>
                    <td className="px-4 py-3.5">
                      <Link
                        href={`${basePath}/${bug.bugKey}`}
                        className="font-semibold text-foreground hover:text-accent hover:underline"
                      >
                        {bug.title}
                      </Link>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                        {bug.task && (
                          <span>
                            {bug.task.issueKey} · {bug.task.title}
                          </span>
                        )}
                        {bug.notesCount > 0 && (
                          <span className="inline-flex items-center gap-0.5">
                            <MessageSquare className="h-3 w-3" aria-hidden="true" />
                            {bug.notesCount}
                          </span>
                        )}
                        {bug.attachmentsCount > 0 && (
                          <span className="inline-flex items-center gap-0.5">
                            <Paperclip className="h-3 w-3" aria-hidden="true" />
                            {bug.attachmentsCount}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-foreground">
                        {bug.project?.name ?? "—"}
                      </p>
                      {bug.customer && (
                        <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                          <Link
                            href={`${portalBase}/customers/${bug.customer.id}`}
                            className="hover:text-accent"
                          >
                            {bug.customer.name}
                          </Link>
                          {bug.branch && (
                            <>
                              <span>·</span>
                              <Link
                                href={`${portalBase}/customers/${bug.customer.id}/branches/${bug.branch.id}`}
                                className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-foreground hover:text-accent"
                              >
                                {bug.branch.name}
                              </Link>
                            </>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-foreground/85">
                      {bug.assignedTo
                        ? bug.assignedTo.name ?? bug.assignedTo.email
                        : "Unassigned"}
                    </td>
                    <td className="px-4 py-3.5 text-foreground/85">
                      {bug.reviewer
                        ? bug.reviewer.name ?? bug.reviewer.email
                        : "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-secondary">
                          <div
                            className="h-full rounded-full bg-accent"
                            style={{ width: `${bug.progress}%` }}
                          />
                        </div>
                        <span className="font-mono text-[11px] font-semibold text-foreground">
                          {bug.progress}%
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <IssuePriorityBadge priority={bug.priority} />
                    </td>
                    <td className="px-4 py-3.5">
                      <BugStatusBadge
                        status={bug.status}
                        reviewDecision={bug.reviewDecision}
                      />
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-muted-foreground">
                      {formatDate(bug.createdAt)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        href={`${basePath}/${bug.bugKey}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1.5 text-[11px] font-semibold text-foreground hover:bg-secondary"
                      >
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        View
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border bg-background/60 px-4 py-3 text-xs">
            <span className="text-muted-foreground">
              Page {currentPage} of {totalPages} ({totalCount} total)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => updateUrl({ page: currentPage - 1 })}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1.5 font-semibold text-foreground disabled:opacity-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Prev
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => updateUrl({ page: currentPage + 1 })}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1.5 font-semibold text-foreground disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
