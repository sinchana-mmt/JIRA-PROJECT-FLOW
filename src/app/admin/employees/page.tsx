import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Role } from "@prisma/client";
import { UserPlus, Users, UserCheck, UserX } from "lucide-react";
import { requireRole } from "@/lib/auth";
import {
  getEmployeeStatsSummary,
  listEmployeeDepartments,
  listEmployees,
  type EmployeeSortOption,
  type EmployeeStatusFilter,
} from "@/lib/employees";
import { EmployeeDirectoryClient } from "@/components/admin/employees/EmployeeDirectoryClient";

export const metadata: Metadata = {
  title: "Employees — Admin | ProjectFlow",
  description: "Manage ProjectFlow employee accounts, status, and workload.",
};

interface EmployeesSearchParams {
  q?: string;
  status?: string;
  department?: string;
  sort?: string;
  page?: string;
}

function parseStatus(value?: string): EmployeeStatusFilter {
  if (value === "active" || value === "inactive") return value;
  return "all";
}

function parseSort(value?: string): EmployeeSortOption {
  if (
    value === "oldest" ||
    value === "name_asc" ||
    value === "name_desc"
  ) {
    return value;
  }
  return "newest";
}

async function EmployeesDirectoryContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<EmployeesSearchParams>;
}) {
  await requireRole(Role.ADMIN);

  const params = await searchParamsPromise;
  const q = params.q?.trim() ?? "";
  const status = parseStatus(params.status);
  const department = params.department?.trim() ?? "";
  const sort = parseSort(params.sort);
  const parsedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const [stats, departments, directory] = await Promise.all([
    getEmployeeStatsSummary(),
    listEmployeeDepartments(),
    listEmployees({ q, status, department, sort, page, pageSize: 10 }),
  ]);

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Employee Directory
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage team member accounts, invitations, activation status, and
            workload visibility.
          </p>
        </div>

        <Link
          href="/admin/employees/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary/10 transition-all hover:-translate-y-0.5 hover:opacity-95"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          Add Employee
        </Link>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Total Employees
            </p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">
              {stats.total}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-accent">
            <Users className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Active Accounts
            </p>
            <p className="mt-1 text-2xl font-extrabold text-success">
              {stats.active}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/12 text-success">
            <UserCheck className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Inactive Accounts
            </p>
            <p className="mt-1 text-2xl font-extrabold text-destructive">
              {stats.inactive}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-destructive/12 text-destructive">
            <UserX className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
      </div>

      {/* Directory Table / Cards */}
      <EmployeeDirectoryClient
        employees={directory.employees}
        departments={departments}
        totalCount={directory.totalCount}
        totalPages={directory.totalPages}
        currentPage={directory.currentPage}
        initialQuery={q}
        initialStatus={status}
        initialDepartment={department}
        initialSort={sort}
      />
    </div>
  );
}

export default function AdminEmployeesPage({
  searchParams,
}: {
  searchParams: Promise<EmployeesSearchParams>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-16 animate-pulse rounded-2xl bg-secondary" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
          </div>
          <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <EmployeesDirectoryContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
