"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Search,
  Building2,
  GitBranch,
  Plus,
  Eye,
  Pencil,
  Archive,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  X,
} from "lucide-react";
import type {
  CustomerBranchStatusFilter,
  CustomerProjectFilter,
  CustomerSortOption,
  CustomerStatusFilter,
  CustomerSummaryItem,
} from "@/lib/customers";
import {
  archiveCustomerAction,
  reactivateCustomerAction,
} from "@/app/actions/customers";
import { CustomerStatusBadge } from "@/components/admin/customers/CustomerArchiveButton";
import { CustomerForm } from "@/components/admin/customers/CustomerForm";

interface CustomerDirectoryClientProps {
  customers: CustomerSummaryItem[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  cities: string[];
  states: string[];
  initialQuery: string;
  initialStatus: CustomerStatusFilter;
  initialProjectFilter: CustomerProjectFilter;
  initialBranchStatus: CustomerBranchStatusFilter;
  initialCity: string;
  initialState: string;
  initialLocation: string;
  initialSort: CustomerSortOption;
  readOnly?: boolean;
  routePrefix?: "/admin" | "/employee";
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

/**
 * Shared Customers & Branches directory for Admin (full create/edit/archive)
 * and Employee (read-only view scoped to permitted customers & branches).
 */
export function CustomerDirectoryClient({
  customers,
  totalCount,
  totalPages,
  currentPage,
  cities,
  states,
  initialQuery,
  initialStatus,
  initialProjectFilter,
  initialBranchStatus,
  initialCity,
  initialState,
  initialLocation,
  initialSort,
  readOnly = false,
  routePrefix = "/admin",
}: CustomerDirectoryClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [locationInput, setLocationInput] = useState(initialLocation);
  const [createOpen, setCreateOpen] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<CustomerSummaryItem | null>(
    null
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!createOpen && !archiveTarget) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setCreateOpen(false);
        setArchiveTarget(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [createOpen, archiveTarget]);

  const updateUrl = (params: {
    q?: string;
    status?: CustomerStatusFilter;
    projects?: CustomerProjectFilter;
    branchStatus?: CustomerBranchStatusFilter;
    city?: string;
    state?: string;
    location?: string;
    sort?: CustomerSortOption;
    page?: number;
  }) => {
    const next = new URLSearchParams();
    const q = params.q !== undefined ? params.q.trim() : initialQuery;
    const status = params.status ?? initialStatus;
    const projects = params.projects ?? initialProjectFilter;
    const branchStatus = params.branchStatus ?? initialBranchStatus;
    const city = params.city !== undefined ? params.city : initialCity;
    const state = params.state !== undefined ? params.state : initialState;
    const location =
      params.location !== undefined ? params.location.trim() : initialLocation;
    const sort = params.sort ?? initialSort;
    const page = params.page ?? 1;

    if (q) next.set("q", q);
    if (status !== "all") next.set("status", status);
    if (projects !== "all") next.set("projects", projects);
    if (branchStatus !== "all") next.set("branchStatus", branchStatus);
    if (city) next.set("city", city);
    if (state) next.set("state", state);
    if (location) next.set("location", location);
    if (sort !== "newest") next.set("sort", sort);
    if (page > 1) next.set("page", String(page));

    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const handleConfirmArchive = () => {
    if (!archiveTarget || readOnly) return;
    setActionError(null);
    startTransition(async () => {
      const res = await archiveCustomerAction(archiveTarget.id);
      if (!res.success) {
        setActionError(res.error ?? "Unable to archive customer.");
        return;
      }
      setArchiveTarget(null);
      router.refresh();
    });
  };

  const handleReactivate = (customerId: string) => {
    if (readOnly) return;
    setActionError(null);
    startTransition(async () => {
      const res = await reactivateCustomerAction(customerId);
      if (!res.success) {
        setActionError(res.error ?? "Unable to reactivate customer.");
        return;
      }
      router.refresh();
    });
  };

  const hasFilters =
    Boolean(initialQuery) ||
    initialStatus !== "all" ||
    initialProjectFilter !== "all" ||
    initialBranchStatus !== "all" ||
    Boolean(initialCity) ||
    Boolean(initialState) ||
    Boolean(initialLocation);

  return (
    <div className="space-y-4">
      {/* Search & Multi-Faceted Filters Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateUrl({ q: searchInput, location: locationInput, page: 1 });
            }}
            className="flex flex-1 flex-wrap gap-2"
          >
            <div className="relative min-w-[240px] flex-1">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search Customer ID, company, contact, email, phone, branch ID, city, state, country..."
                aria-label="Search customers and branches"
                className="w-full rounded-xl border border-border bg-background py-2 pr-3 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>

            <div className="relative min-w-[180px] sm:w-48">
              <MapPin
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/80"
                aria-hidden="true"
              />
              <input
                type="text"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                placeholder="Branch location..."
                aria-label="Filter by branch location"
                className="w-full rounded-xl border border-border bg-background py-2 pr-3 pl-8 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>

            <button
              type="submit"
              className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
            >
              Search
            </button>
          </form>

          {!readOnly && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Create Customer
            </button>
          )}
        </div>

        {/* Filter Row */}
        <div className="flex flex-wrap items-center gap-2.5 border-t border-border pt-3">
          <select
            aria-label="Filter by customer status"
            value={initialStatus}
            onChange={(e) =>
              updateUrl({
                status: e.target.value as CustomerStatusFilter,
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="ACTIVE">Active Customers</option>
            <option value="INACTIVE">Inactive Customers</option>
          </select>

          <select
            aria-label="Filter by branch status"
            value={initialBranchStatus}
            onChange={(e) =>
              updateUrl({
                branchStatus: e.target.value as CustomerBranchStatusFilter,
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="all">All Branch States</option>
            <option value="with_active_branches">With Active Branches</option>
            <option value="with_inactive_branches">With Inactive Branches</option>
            <option value="without_branches">Without Branches</option>
          </select>

          <select
            aria-label="Filter by city"
            value={initialCity}
            onChange={(e) => updateUrl({ city: e.target.value, page: 1 })}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="">All Cities</option>
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by state"
            value={initialState}
            onChange={(e) => updateUrl({ state: e.target.value, page: 1 })}
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="">All States</option>
            {states.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by project association"
            value={initialProjectFilter}
            onChange={(e) =>
              updateUrl({
                projects: e.target.value as CustomerProjectFilter,
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="all">All Customers</option>
            <option value="with_projects">With Projects</option>
            <option value="without_projects">Without Projects</option>
          </select>

          <select
            aria-label="Sort customers"
            value={initialSort}
            onChange={(e) =>
              updateUrl({
                sort: e.target.value as CustomerSortOption,
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="name_asc">Name (A–Z)</option>
            <option value="name_desc">Name (Z–A)</option>
            <option value="projects_desc">Most Projects</option>
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setLocationInput("");
                router.push(pathname);
              }}
              className="rounded-xl border border-border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-background hover:text-foreground"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {actionError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/35 bg-destructive/10 px-4 py-3 text-xs font-medium text-destructive"
        >
          {actionError}
        </div>
      )}

      {/* Results */}
      {customers.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-white px-6 py-14 text-center shadow-xs">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-accent">
            <Building2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-base font-bold text-foreground">
            {hasFilters
              ? "No customers or branches match your search"
              : "No customers available"}
          </h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            {hasFilters
              ? "Try adjusting your search keywords, branch location, or status filters."
              : readOnly
                ? "Customers associated with your assigned projects will appear here."
                : "Create your first customer organization to link branches and projects cleanly."}
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setLocationInput("");
                router.push(pathname);
              }}
              className="mt-4 rounded-xl border border-border px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
            >
              Reset Filters
            </button>
          ) : !readOnly ? (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:opacity-95"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add Customer
            </button>
          ) : null}
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-border bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-background text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3.5">Customer ID</th>
                    <th className="px-4 py-3.5">Company &amp; Contact</th>
                    <th className="px-4 py-3.5">Email &amp; Phone</th>
                    <th className="px-4 py-3.5">Branches &amp; Locations</th>
                    <th className="px-4 py-3.5">Projects</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Created</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {customers.map((customer) => {
                    const matchedBranches = customer.branches.filter(
                      (b) => b.isSearchMatch
                    );
                    const previewBranches =
                      matchedBranches.length > 0
                        ? matchedBranches
                        : customer.branches.slice(0, 3);
                    const extraBranches =
                      matchedBranches.length > 0
                        ? 0
                        : Math.max(0, customer.branches.length - 3);

                    return (
                      <tr
                        key={customer.id}
                        className="align-top transition-colors hover:bg-background"
                      >
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <Link
                            href={`${routePrefix}/customers/${customer.id}`}
                            className="rounded-md border border-accent/45 bg-secondary px-2 py-0.5 font-mono text-xs font-bold text-foreground hover:border-accent"
                          >
                            {customer.customerCode}
                          </Link>
                        </td>

                        <td className="max-w-[230px] px-4 py-3.5">
                          <Link
                            href={`${routePrefix}/customers/${customer.id}`}
                            className="block truncate font-semibold text-foreground hover:text-accent"
                          >
                            {customer.name}
                          </Link>
                          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                            {customer.contactPerson
                              ? `Contact: ${customer.contactPerson}`
                              : customer.industry ?? "No contact listed"}
                          </p>
                          {customer.website && (
                            <p className="truncate text-[11px] text-accent">
                              {customer.website}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-xs">
                          <p className="font-medium text-foreground">
                            {customer.email}
                          </p>
                          {customer.phone && (
                            <p className="text-[11px] text-muted-foreground">
                              {customer.phone}
                            </p>
                          )}
                        </td>

                        <td className="max-w-[280px] px-4 py-3.5 text-xs">
                          {customer.branches.length === 0 ? (
                            <span className="text-muted-foreground">
                              No branches
                            </span>
                          ) : (
                            <div className="flex flex-wrap gap-1.5">
                              {previewBranches.map((b) => {
                                const loc = [b.city, b.state]
                                  .filter(Boolean)
                                  .join(", ");
                                return (
                                  <Link
                                    key={b.id}
                                    href={`${routePrefix}/customers/${customer.id}/branches/${b.id}`}
                                    className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium transition-colors ${
                                      b.isSearchMatch
                                        ? "border-accent bg-accent/15 font-semibold text-foreground"
                                        : "border-border bg-background text-foreground/85 hover:border-accent/60"
                                    }`}
                                  >
                                    <GitBranch
                                      className="h-3 w-3 shrink-0 text-accent"
                                      aria-hidden="true"
                                    />
                                    <span className="font-mono text-[10px]">
                                      {b.branchCode}
                                    </span>
                                    <span>{b.name}</span>
                                    {loc && (
                                      <span className="text-muted-foreground">
                                        · {loc}
                                      </span>
                                    )}
                                  </Link>
                                );
                              })}
                              {extraBranches > 0 && (
                                <Link
                                  href={`${routePrefix}/customers/${customer.id}`}
                                  className="rounded-lg border border-border bg-white px-2 py-0.5 text-[11px] font-semibold text-muted-foreground hover:text-foreground"
                                >
                                  +{extraBranches} more
                                </Link>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span className="rounded-lg border border-border bg-background px-2.5 py-1 font-mono text-xs font-semibold text-foreground">
                            {customer.projectCount}
                          </span>
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5">
                          <CustomerStatusBadge status={customer.status} />
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-muted-foreground">
                          {formatDate(customer.createdAt)}
                        </td>

                        <td className="whitespace-nowrap px-5 py-3.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <Link
                              href={`${routePrefix}/customers/${customer.id}`}
                              aria-label={`View ${customer.name}`}
                              className="rounded-lg border border-border p-1.5 text-muted-foreground hover:border-accent/60 hover:bg-secondary hover:text-foreground"
                            >
                              <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                            {!readOnly && (
                              <>
                                <Link
                                  href={`/admin/customers/${customer.id}/edit`}
                                  aria-label={`Edit ${customer.name}`}
                                  className="rounded-lg border border-border p-1.5 text-muted-foreground hover:border-accent/60 hover:bg-secondary hover:text-foreground"
                                >
                                  <Pencil
                                    className="h-3.5 w-3.5"
                                    aria-hidden="true"
                                  />
                                </Link>
                                {customer.status === "ACTIVE" ? (
                                  <button
                                    type="button"
                                    disabled={isPending}
                                    onClick={() => setArchiveTarget(customer)}
                                    aria-label={`Archive ${customer.name}`}
                                    className="rounded-lg border border-border p-1.5 text-muted-foreground hover:border-warning/45 hover:bg-warning/15 hover:text-foreground"
                                  >
                                    <Archive
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={isPending}
                                    onClick={() =>
                                      handleReactivate(customer.id)
                                    }
                                    aria-label={`Reactivate ${customer.name}`}
                                    className="rounded-lg border border-border p-1.5 text-muted-foreground hover:border-success/45 hover:bg-success/12 hover:text-success"
                                  >
                                    <RotateCcw
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {customers.map((customer) => (
              <div
                key={customer.id}
                className="rounded-2xl border border-border bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="rounded-md border border-accent/45 bg-secondary px-2 py-0.5 font-mono text-[11px] font-bold text-foreground">
                      {customer.customerCode}
                    </span>
                    <Link
                      href={`${routePrefix}/customers/${customer.id}`}
                      className="mt-1.5 block truncate text-sm font-bold text-foreground"
                    >
                      {customer.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {customer.contactPerson
                        ? `${customer.contactPerson} · `
                        : ""}
                      {customer.email}
                    </p>
                  </div>
                  <CustomerStatusBadge status={customer.status} />
                </div>

                {customer.branches.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {customer.branches.map((b) => (
                      <Link
                        key={b.id}
                        href={`${routePrefix}/customers/${customer.id}/branches/${b.id}`}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-medium ${
                          b.isSearchMatch
                            ? "border-accent bg-accent/15 font-semibold text-foreground"
                            : "border-border bg-background text-foreground/85"
                        }`}
                      >
                        <span className="font-mono text-[10px]">
                          {b.branchCode}
                        </span>
                        <span>{b.name}</span>
                        {b.city && (
                          <span className="text-muted-foreground">
                            · {b.city}
                          </span>
                        )}
                      </Link>
                    ))}
                  </div>
                )}

                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-background p-3 text-xs">
                  <div>
                    <span className="text-muted-foreground">Branches: </span>
                    <span className="font-mono font-semibold text-foreground">
                      {customer.branchCount}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Projects: </span>
                    <span className="font-mono font-semibold text-foreground">
                      {customer.projectCount}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-end gap-2 border-t border-border pt-3">
                  <Link
                    href={`${routePrefix}/customers/${customer.id}`}
                    className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-foreground/85"
                  >
                    View
                  </Link>
                  {!readOnly && (
                    <>
                      <Link
                        href={`/admin/customers/${customer.id}/edit`}
                        className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-foreground/85"
                      >
                        Edit
                      </Link>
                      {customer.status === "ACTIVE" ? (
                        <button
                          type="button"
                          onClick={() => setArchiveTarget(customer)}
                          className="rounded-lg border border-warning/45 px-2.5 py-1 text-xs font-semibold text-foreground"
                        >
                          Archive
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleReactivate(customer.id)}
                          className="rounded-lg border border-success/45 px-2.5 py-1 text-xs font-semibold text-success"
                        >
                          Activate
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between rounded-2xl border border-border bg-white px-4 py-3 text-xs text-muted-foreground shadow-xs">
              <span>
                Page {currentPage} of {totalPages} ({totalCount} customers)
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
        </>
      )}

      {/* Create Customer Modal (Admin only) */}
      {!readOnly && createOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-customer-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-[1px]"
          onClick={() => setCreateOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border bg-background px-6 py-4">
              <div className="flex items-center gap-2">
                <Building2 className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
                <h2
                  id="create-customer-modal-title"
                  className="text-base font-bold text-foreground"
                >
                  Create New Customer
                </h2>
              </div>
              <button
                type="button"
                aria-label="Close modal"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg border border-border bg-white p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto p-6">
              <CustomerForm
                mode="create"
                isModal
                onCancel={() => setCreateOpen(false)}
                onCreated={() => {
                  setCreateOpen(false);
                  router.refresh();
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Archive Confirmation Modal (Admin only) */}
      {!readOnly && archiveTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="archive-customer-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4 backdrop-blur-[1px]"
          onClick={() => setArchiveTarget(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              id="archive-customer-modal-title"
              className="text-base font-bold text-foreground"
            >
              Archive {archiveTarget.name}?
            </h3>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              This will mark{" "}
              <span className="font-mono font-semibold text-foreground">
                {archiveTarget.customerCode}
              </span>{" "}
              as <span className="font-semibold text-foreground">INACTIVE</span>
              . All associated branches, projects, and history remain preserved.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={isPending}
                onClick={() => setArchiveTarget(null)}
                className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground hover:bg-background"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isPending}
                onClick={handleConfirmArchive}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
              >
                {isPending && (
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin"
                    aria-hidden="true"
                  />
                )}
                Confirm Archive
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
