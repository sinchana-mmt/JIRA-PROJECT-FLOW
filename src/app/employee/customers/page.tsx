import { Suspense } from "react";
import type { Metadata } from "next";
import { CustomerStatus, Role } from "@prisma/client";
import { Building2 } from "lucide-react";
import { requireRole } from "@/lib/auth";
import {
  getCustomerBranchFilterOptions,
  listCustomers,
  type CustomerBranchStatusFilter,
  type CustomerProjectFilter,
  type CustomerSortOption,
  type CustomerStatusFilter,
} from "@/lib/customers";
import { CustomerDirectoryClient } from "@/components/admin/customers/CustomerDirectoryClient";

export const metadata: Metadata = {
  title: "Customers — Employee | ProjectFlow",
  description:
    "View customer organizations and office branches associated with your assigned projects.",
};

interface CustomersSearchParams {
  q?: string;
  status?: string;
  projects?: string;
  branchStatus?: string;
  city?: string;
  state?: string;
  location?: string;
  sort?: string;
  page?: string;
}

const VALID_STATUSES = new Set<string>(["ACTIVE", "INACTIVE"]);

function parseStatus(val?: string): CustomerStatusFilter {
  return val && VALID_STATUSES.has(val) ? (val as CustomerStatus) : "all";
}

function parseProjectFilter(val?: string): CustomerProjectFilter {
  if (val === "with_projects" || val === "without_projects") return val;
  return "all";
}

function parseBranchStatusFilter(val?: string): CustomerBranchStatusFilter {
  if (
    val === "with_active_branches" ||
    val === "with_inactive_branches" ||
    val === "without_branches"
  ) {
    return val;
  }
  return "all";
}

function parseSort(val?: string): CustomerSortOption {
  if (
    val === "oldest" ||
    val === "name_asc" ||
    val === "name_desc" ||
    val === "projects_desc"
  ) {
    return val;
  }
  return "newest";
}

async function EmployeeCustomersContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<CustomersSearchParams>;
}) {
  const employee = await requireRole(Role.EMPLOYEE);
  const params = await searchParamsPromise;

  const q = params.q?.trim() ?? "";
  const status = parseStatus(params.status);
  const projectFilter = parseProjectFilter(params.projects);
  const branchStatus = parseBranchStatusFilter(params.branchStatus);
  const city = params.city?.trim() ?? "";
  const state = params.state?.trim() ?? "";
  const location = params.location?.trim() ?? "";
  const sort = parseSort(params.sort);
  const page = Number(params.page) || 1;
  const viewer = { id: employee.id, role: employee.role };

  const [branchFilterOpts, directory] = await Promise.all([
    getCustomerBranchFilterOptions(viewer),
    listCustomers({
      viewer,
      q,
      status,
      projectFilter,
      branchStatus,
      city,
      state,
      location,
      sort,
      page,
      pageSize: 10,
    }),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Customers &amp; Branches
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            View client companies and branch locations connected to your
            assigned projects and tasks.
          </p>
        </div>

        <span className="inline-flex items-center gap-2 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground shadow-2xs">
          <Building2 className="h-4 w-4 text-accent" aria-hidden="true" />
          {directory.totalCount} Authorized{" "}
          {directory.totalCount === 1 ? "Customer" : "Customers"}
        </span>
      </div>

      <CustomerDirectoryClient
        customers={directory.customers}
        totalCount={directory.totalCount}
        totalPages={directory.totalPages}
        currentPage={directory.currentPage}
        cities={branchFilterOpts.cities}
        states={branchFilterOpts.states}
        initialQuery={q}
        initialStatus={status}
        initialProjectFilter={projectFilter}
        initialBranchStatus={branchStatus}
        initialCity={city}
        initialState={state}
        initialLocation={location}
        initialSort={sort}
        readOnly
        routePrefix="/employee"
      />
    </div>
  );
}

export default function EmployeeCustomersPage({
  searchParams,
}: {
  searchParams: Promise<CustomersSearchParams>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-20 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-72 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <EmployeeCustomersContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
