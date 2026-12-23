"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import {
  Building2,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  GitBranch,
  History,
  ListChecks,
  AlertOctagon,
  Search,
} from "lucide-react";
import type { CustomerSelectOption } from "@/lib/customers";
import type { HistoryEntryItem } from "@/lib/history";
import { UserAvatar } from "@/components/UserAvatar";

interface HistoryTimelineClientProps {
  role: Role;
  entries: HistoryEntryItem[];
  categories: string[];
  customers: CustomerSelectOption[];
  projects: Array<{
    id: string;
    name: string;
    customerId: string | null;
    branchId: string | null;
  }>;
  totalCount: number;
  totalPages: number;
  currentPage: number;
  initialQuery: string;
  initialCustomerId: string;
  initialBranchId: string;
  initialProjectId: string;
  initialCategory: string;
}

function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

export function HistoryTimelineClient({
  role,
  entries,
  categories,
  customers,
  projects,
  totalCount,
  totalPages,
  currentPage,
  initialQuery,
  initialCustomerId,
  initialBranchId,
  initialProjectId,
  initialCategory,
}: HistoryTimelineClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [searchInput, setSearchInput] = useState(initialQuery);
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
    category?: string;
    page?: number;
  }) => {
    const next = new URLSearchParams();
    const q = overrides.q !== undefined ? overrides.q.trim() : initialQuery;
    const customerId =
      overrides.customerId !== undefined ? overrides.customerId : initialCustomerId;
    const branchId =
      overrides.branchId !== undefined ? overrides.branchId : initialBranchId;
    const projectId = overrides.projectId ?? initialProjectId;
    const category = overrides.category ?? initialCategory;
    const page = overrides.page ?? 1;

    if (q) next.set("q", q);
    if (customerId !== "all") next.set("customerId", customerId);
    if (branchId !== "all") next.set("branchId", branchId);
    if (projectId !== "all") next.set("projectId", projectId);
    if (category !== "all") next.set("category", category);
    if (page > 1) next.set("page", String(page));

    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const hasFilters =
    Boolean(initialQuery) ||
    initialCustomerId !== "all" ||
    initialBranchId !== "all" ||
    initialProjectId !== "all" ||
    initialCategory !== "all";

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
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
                placeholder="Search activity, user, customer, project, or key..."
                aria-label="Search history"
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

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                router.push(pathname);
              }}
              className="text-xs font-semibold text-accent hover:underline"
            >
              Reset Filters
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <select
            aria-label="Filter history by customer"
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
            aria-label="Filter history by branch"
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

          <select
            aria-label="Filter history by project"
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

          <select
            aria-label="Filter history by event category"
            value={initialCategory}
            onChange={(e) =>
              updateUrl({ category: e.target.value, page: 1 })
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="all">All Event Categories</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Timeline List */}
      <div className="rounded-2xl border border-border bg-white shadow-xs">
        {entries.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <History
              className="mx-auto h-8 w-8 text-muted-foreground/60"
              aria-hidden="true"
            />
            <p className="mt-3 text-sm font-bold text-foreground">
              No matching activity history
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Actions across customers, branches, projects, tasks, and issues are
              recorded automatically.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {entries.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-col gap-2 px-5 py-4 text-xs sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <UserAvatar
                    name={entry.actor.name}
                    email={entry.actor.email}
                    image={entry.actor.image}
                    size="sm"
                  />
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-border bg-secondary px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-foreground">
                        {entry.category}
                      </span>
                      <p className="text-foreground/90">
                        <span className="font-semibold text-foreground">
                          {entry.actor.name ?? entry.actor.email}
                        </span>{" "}
                        {entry.action}
                      </p>
                    </div>

                    {entry.description && (
                      <p className="text-[11px] text-muted-foreground">
                        {entry.description}
                      </p>
                    )}

                    {/* Context Chips linking Customer -> Branch -> Project -> Task / Issue */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5 text-[11px]">
                      {entry.customer && (
                        <Link
                          href={`${portalBase}/customers/${entry.customer.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 font-medium text-foreground hover:border-accent hover:text-accent"
                        >
                          <Building2 className="h-3 w-3 text-accent" aria-hidden="true" />
                          {entry.customer.customerCode} · {entry.customer.name}
                        </Link>
                      )}
                      {entry.customer && entry.branch && (
                        <Link
                          href={`${portalBase}/customers/${entry.customer.id}/branches/${entry.branch.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 font-medium text-foreground hover:border-accent hover:text-accent"
                        >
                          <GitBranch className="h-3 w-3 text-accent" aria-hidden="true" />
                          {entry.branch.branchCode} · {entry.branch.name}
                        </Link>
                      )}
                      {entry.project && (
                        <Link
                          href={`${portalBase}/projects/${entry.project.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 font-medium text-foreground hover:border-accent hover:text-accent"
                        >
                          <FolderKanban className="h-3 w-3 text-accent" aria-hidden="true" />
                          {entry.project.name}
                        </Link>
                      )}
                      {entry.task && (
                        <Link
                          href={`${portalBase}/tasks/${entry.task.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 font-medium text-foreground hover:border-accent hover:text-accent"
                        >
                          <ListChecks className="h-3 w-3 text-accent" aria-hidden="true" />
                          {entry.task.issueKey}
                        </Link>
                      )}
                      {entry.issue && (
                        <Link
                          href={`${portalBase}/issues/${entry.issue.ticketKey ?? entry.issue.id}`}
                          className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 font-medium text-foreground hover:border-accent hover:text-accent"
                        >
                          <AlertOctagon className="h-3 w-3 text-accent" aria-hidden="true" />
                          {entry.issue.ticketKey ?? entry.issue.title}
                        </Link>
                      )}
                    </div>
                  </div>
                </div>

                <span className="shrink-0 text-[11px] text-muted-foreground sm:text-right">
                  {formatDateTime(entry.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-2xl border border-border bg-white px-4 py-3 text-xs text-muted-foreground shadow-xs">
          <span>
            Page {currentPage} of {totalPages} ({totalCount} entries)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={currentPage <= 1}
              onClick={() => updateUrl({ page: currentPage - 1 })}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 font-semibold text-foreground/85 hover:bg-background disabled:opacity-40"
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Prev
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages}
              onClick={() => updateUrl({ page: currentPage + 1 })}
              className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 font-semibold text-foreground/85 hover:bg-background disabled:opacity-40"
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
