import { Suspense } from "react";
import type { Metadata } from "next";
import { CustomerStatus, Role } from "@prisma/client";
import { Building2, CheckCircle2, FolderKanban, GitBranch } from "lucide-react";
import { requireRole } from "@/lib/auth";
import {
  getCustomerBranchFilterOptions,
  getCustomerStatsSummary,
  listCustomers,
  type CustomerBranchStatusFilter,
  type CustomerProjectFilter,
  type CustomerSortOption,
  type CustomerStatusFilter,
} from "@/lib/customers";
import { CustomerDirectoryClient } from "@/components/admin/customers/CustomerDirectoryClient";

export const metadata: Metadata = {
  title: "Customers — Admin | ProjectFlow",
  description:
    "Manage customer organizations, office branches, and associated projects.",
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

async function CustomersDirectoryContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<CustomersSearchParams>;
}) {
  await requireRole(Role.ADMIN);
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

  const [stats, branchFilterOpts, directory] = await Promise.all([
    getCustomerStatsSummary(),
    getCustomerBranchFilterOptions(),
    listCustomers({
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
      <div>
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Customer &amp; Branch Directory
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage customer companies, physical branches, and their connected
          projects, tasks, and issues.
        </p>
      </div>

      {/* 4 Summary Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Total Customers
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-foreground">
              {stats.totalCustomers}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-accent">
            <Building2 className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Active Customers
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-success">
              {stats.activeCustomers}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/12 text-success">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Total Branches
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-foreground">
              {stats.totalBranches}
              <span className="ml-1.5 text-xs font-semibold text-success">
                ({stats.activeBranches} active)
              </span>
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-accent">
            <GitBranch className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Associated Projects
            </p>
            <p className="mt-1.5 text-2xl font-extrabold text-accent">
              {stats.totalAssociatedProjects}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-accent">
            <FolderKanban className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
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
      />
    </div>
  );
}

export default function AdminCustomersPage({
  searchParams,
}: {
  searchParams: Promise<CustomersSearchParams>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-72 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <CustomersDirectoryContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
