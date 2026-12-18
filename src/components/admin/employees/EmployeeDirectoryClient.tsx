"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Search,
  Eye,
  Pencil,
  UserX,
  UserCheck,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Users,
  UserPlus,
} from "lucide-react";
import type {
  EmployeeSummary,
  EmployeeStatusFilter,
  EmployeeSortOption,
} from "@/lib/employees";
import {
  deleteEmployeeAction,
  toggleEmployeeStatusAction,
} from "@/app/actions/employees";
import { UserAvatar } from "@/components/UserAvatar";
import { ConfirmStatusModal } from "@/components/admin/employees/ConfirmStatusModal";
import { ConfirmDeleteModal } from "@/components/admin/employees/ConfirmDeleteModal";

interface EmployeeDirectoryClientProps {
  employees: EmployeeSummary[];
  departments: string[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  initialQuery: string;
  initialStatus: EmployeeStatusFilter;
  initialDepartment: string;
  initialSort: EmployeeSortOption;
}

function formatDate(date: Date | null): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

/**
 * Interactive employee directory table & mobile card list with search (name, email, Employee ID),
 * department & status filters, sorting, pagination, activation toggle, and safe deletion confirmation.
 */
export function EmployeeDirectoryClient({
  employees,
  departments,
  totalCount,
  totalPages,
  currentPage,
  initialQuery,
  initialStatus,
  initialDepartment,
  initialSort,
}: EmployeeDirectoryClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [modalTarget, setModalTarget] = useState<EmployeeSummary | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<EmployeeSummary | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const updateUrl = (params: {
    q?: string;
    status?: EmployeeStatusFilter;
    department?: string;
    sort?: EmployeeSortOption;
    page?: number;
  }) => {
    const next = new URLSearchParams();
    const q = params.q !== undefined ? params.q.trim() : initialQuery;
    const status = params.status ?? initialStatus;
    const department =
      params.department !== undefined ? params.department : initialDepartment;
    const sort = params.sort ?? initialSort;
    const page = params.page ?? 1;

    if (q) next.set("q", q);
    if (status !== "all") next.set("status", status);
    if (department) next.set("department", department);
    if (sort !== "newest") next.set("sort", sort);
    if (page > 1) next.set("page", String(page));

    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    updateUrl({ q: searchInput, page: 1 });
  };

  const handleConfirmToggle = () => {
    if (!modalTarget) return;
    setStatusError(null);
    startTransition(async () => {
      const res = await toggleEmployeeStatusAction(
        modalTarget.id,
        !modalTarget.isActive
      );
      if (!res.success) {
        setStatusError(res.error ?? "Unable to update employee status.");
        return;
      }
      setModalTarget(null);
      router.refresh();
    });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    setDeleteError(null);
    startTransition(async () => {
      const res = await deleteEmployeeAction(deleteTarget.id);
      if (!res.success) {
        setDeleteError(res.error ?? "Unable to delete employee.");
        return;
      }
      setActionMessage(res.message ?? "Employee removed safely.");
      setDeleteTarget(null);
      router.refresh();
    });
  };

  const hasActiveFilters = Boolean(
    initialQuery || initialStatus !== "all" || initialDepartment
  );

  return (
    <div className="space-y-4">
      {actionMessage && (
        <div
          role="status"
          className="flex items-center justify-between rounded-xl border border-success/35 bg-success/12 px-4 py-3 text-xs font-medium text-foreground"
        >
          <span>{actionMessage}</span>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="ml-4 font-semibold text-muted-foreground hover:text-foreground"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Search, Filter & Sort Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by name, email, or Employee ID..."
              aria-label="Search employees"
              className="w-full rounded-xl border border-border bg-background py-2 pr-3 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by department"
            value={initialDepartment}
            onChange={(e) =>
              updateUrl({
                department: e.target.value,
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="">All Departments</option>
            {departments.map((dept) => (
              <option key={dept} value={dept}>
                {dept}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by account status"
            value={initialStatus}
            onChange={(e) =>
              updateUrl({
                status: e.target.value as EmployeeStatusFilter,
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </select>

          <select
            aria-label="Sort employees"
            value={initialSort}
            onChange={(e) =>
              updateUrl({
                sort: e.target.value as EmployeeSortOption,
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="newest">Newest Joined</option>
            <option value="oldest">Oldest Joined</option>
            <option value="name_asc">Name (A–Z)</option>
            <option value="name_desc">Name (Z–A)</option>
          </select>
        </div>
      </div>

      {/* Empty State */}
      {employees.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-white px-6 py-14 text-center shadow-xs">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-accent">
            <Users className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-base font-bold text-foreground">
            {hasActiveFilters
              ? "No employees match your filters"
              : "No employees registered yet"}
          </h3>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
            {hasActiveFilters
              ? "Try clearing your search term or changing the department or status filter."
              : "Add your first employee or invite team members so they can be assigned to projects and tasks."}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {hasActiveFilters && (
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
              href="/admin/employees/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs"
            >
              <UserPlus className="h-4 w-4" aria-hidden="true" />
              Add Employee
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Desktop Responsive Table */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-border bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-background text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-5 py-3.5">Employee</th>
                    <th className="px-4 py-3.5">Department / Role</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-4 py-3.5">Projects</th>
                    <th className="px-4 py-3.5">Tasks</th>
                    <th className="px-4 py-3.5">Joining Date</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {employees.map((emp) => (
                    <tr
                      key={emp.id}
                      className="transition-colors hover:bg-background"
                    >
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <UserAvatar
                            name={emp.name}
                            email={emp.email}
                            image={emp.image}
                            size="md"
                          />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <Link
                                href={`/admin/employees/${emp.id}`}
                                className="truncate font-semibold text-foreground hover:text-accent"
                              >
                                {emp.name ?? "Unnamed Employee"}
                              </Link>
                              {emp.employeeId && (
                                <span className="rounded-md border border-border bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                                  {emp.employeeId}
                                </span>
                              )}
                              {emp.pendingInvite && (
                                <span className="rounded-md border border-accent/45 bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                                  Invited
                                </span>
                              )}
                            </div>
                            <p className="truncate text-xs text-muted-foreground">
                              {emp.email}
                              {emp.phone ? ` · ${emp.phone}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="text-xs font-semibold text-foreground">
                          {emp.department ?? "—"}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {emp.designation ?? "—"}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                            emp.isActive
                              ? "border-success/35 bg-success/12 text-success"
                              : "border-destructive/35 bg-destructive/12 text-destructive"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              emp.isActive ? "bg-success" : "bg-destructive"
                            }`}
                          />
                          {emp.isActive ? "Active" : "Inactive"}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-foreground/85">
                        {emp.assignedProjectsCount}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-foreground/85">
                        {emp.completedTasksCount}/{emp.assignedTasksCount}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-muted-foreground">
                        {formatDate(emp.joiningDate ?? emp.createdAt)}
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1.5">
                          <Link
                            href={`/admin/employees/${emp.id}`}
                            title="View employee details"
                            className="rounded-lg border border-border p-1.5 text-muted-foreground transition-colors hover:border-accent/60 hover:bg-secondary hover:text-foreground"
                          >
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          </Link>
                          <Link
                            href={`/admin/employees/${emp.id}/edit`}
                            title="Edit employee"
                            className="rounded-lg border border-border p-1.5 text-muted-foreground transition-colors hover:border-accent/60 hover:bg-secondary hover:text-foreground"
                          >
                            <Pencil className="h-4 w-4" aria-hidden="true" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setStatusError(null);
                              setModalTarget(emp);
                            }}
                            title={
                              emp.isActive
                                ? "Deactivate employee"
                                : "Reactivate employee"
                            }
                            className={`rounded-lg border p-1.5 transition-colors ${
                              emp.isActive
                                ? "border-border text-muted-foreground hover:border-warning/60 hover:bg-warning/15 hover:text-foreground"
                                : "border-border text-muted-foreground hover:border-success/35 hover:bg-success/12 hover:text-success"
                            }`}
                          >
                            {emp.isActive ? (
                              <UserX className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <UserCheck className="h-4 w-4" aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setDeleteTarget(emp);
                            }}
                            title="Delete employee"
                            className="rounded-lg border border-border p-1.5 text-muted-foreground transition-colors hover:border-destructive/35 hover:bg-destructive/12 hover:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {employees.map((emp) => (
              <div
                key={emp.id}
                className="rounded-2xl border border-border bg-white p-4 shadow-xs"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <UserAvatar
                      name={emp.name}
                      email={emp.email}
                      image={emp.image}
                      size="md"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/admin/employees/${emp.id}`}
                          className="truncate text-sm font-bold text-foreground"
                        >
                          {emp.name ?? "Unnamed Employee"}
                        </Link>
                        {emp.employeeId && (
                          <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-foreground">
                            {emp.employeeId}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {emp.email}
                      </p>
                      {(emp.department || emp.designation) && (
                        <p className="truncate text-[11px] text-muted-foreground">
                          {[emp.department, emp.designation]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      )}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                      emp.isActive
                        ? "border-success/35 bg-success/12 text-success"
                        : "border-destructive/35 bg-destructive/12 text-destructive"
                    }`}
                  >
                    {emp.isActive ? "Active" : "Inactive"}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-background p-2.5 text-center text-xs">
                  <div>
                    <p className="text-[10px] text-muted-foreground">Projects</p>
                    <p className="font-mono font-bold text-foreground">
                      {emp.assignedProjectsCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground">Tasks</p>
                    <p className="font-mono font-bold text-foreground">
                      {emp.assignedTasksCount}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] text-muted-foreground">Completed</p>
                    <p className="font-mono font-bold text-success">
                      {emp.completedTasksCount}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <span className="text-[11px] text-muted-foreground">
                    Joined {formatDate(emp.joiningDate ?? emp.createdAt)}
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Link
                      href={`/admin/employees/${emp.id}`}
                      className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-foreground/85"
                    >
                      View
                    </Link>
                    <Link
                      href={`/admin/employees/${emp.id}/edit`}
                      className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-foreground/85"
                    >
                      Edit
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setStatusError(null);
                        setModalTarget(emp);
                      }}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                        emp.isActive
                          ? "border-warning/45 bg-warning/15 text-foreground"
                          : "border-success/35 bg-success/12 text-success"
                      }`}
                    >
                      {emp.isActive ? "Deactivate" : "Activate"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeleteTarget(emp);
                      }}
                      className="rounded-lg border border-destructive/35 bg-destructive/12 px-2.5 py-1 text-xs font-semibold text-destructive"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-border bg-white px-4 py-3 text-xs text-muted-foreground shadow-xs sm:flex-row">
            <p>
              Showing page{" "}
              <span className="font-semibold text-foreground">{currentPage}</span>{" "}
              of{" "}
              <span className="font-semibold text-foreground">{totalPages}</span>{" "}
              ({totalCount} total {totalCount === 1 ? "employee" : "employees"})
            </p>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => updateUrl({ page: currentPage - 1 })}
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-3 py-1.5 font-semibold text-foreground/85 hover:bg-background disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => updateUrl({ page: currentPage + 1 })}
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-3 py-1.5 font-semibold text-foreground/85 hover:bg-background disabled:cursor-not-allowed disabled:opacity-45"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      )}

      <ConfirmStatusModal
        open={Boolean(modalTarget)}
        employeeName={modalTarget?.name ?? "Employee"}
        employeeEmail={modalTarget?.email ?? ""}
        nextActive={modalTarget ? !modalTarget.isActive : false}
        isPending={isPending}
        error={statusError}
        onCancel={() => setModalTarget(null)}
        onConfirm={handleConfirmToggle}
      />

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        employeeName={deleteTarget?.name ?? "Employee"}
        employeeCode={deleteTarget?.employeeId ?? null}
        employeeEmail={deleteTarget?.email ?? ""}
        isPending={isPending}
        error={deleteError}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
