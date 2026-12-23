import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ProjectStatus, Role } from "@prisma/client";
import {
  FolderPlus,
  FolderKanban,
  PlayCircle,
  CheckCircle2,
  Archive,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import {
  getProjectStatsSummary,
  listProjects,
  type ProjectSortOption,
  type ProjectStatusFilter,
} from "@/lib/projects";
import { getCustomerSelectOptions } from "@/lib/customers";
import { ProjectDirectoryClient } from "@/components/admin/projects/ProjectDirectoryClient";

export const metadata: Metadata = {
  title: "Projects — Admin | ProjectFlow",
  description: "Manage projects, deadlines, member assignments, and progress.",
};

interface ProjectsSearchParams {
  q?: string;
  status?: string;
  customerId?: string;
  branchId?: string;
  sort?: string;
  page?: string;
}

const VALID_STATUSES = new Set<string>([
  "PLANNING",
  "ACTIVE",
  "IN_PROGRESS",
  "ON_HOLD",
  "COMPLETED",
  "ARCHIVED",
]);

function parseStatus(value?: string): ProjectStatusFilter {
  if (value && VALID_STATUSES.has(value)) {
    return value as ProjectStatus;
  }
  return "all";
}

function parseSort(value?: string): ProjectSortOption {
  if (
    value === "oldest" ||
    value === "deadline_asc" ||
    value === "deadline_desc" ||
    value === "name_asc" ||
    value === "name_desc"
  ) {
    return value;
  }
  return "newest";
}

async function ProjectsDirectoryContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<ProjectsSearchParams>;
}) {
  const admin = await requireRole(Role.ADMIN);

  const params = await searchParamsPromise;
  const q = params.q?.trim() ?? "";
  const status = parseStatus(params.status);
  const customerId = params.customerId?.trim() || "all";
  const branchId = params.branchId?.trim() || "all";
  const sort = parseSort(params.sort);
  const parsedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const [stats, directory, customers] = await Promise.all([
    getProjectStatsSummary(),
    listProjects({
      q,
      status,
      customerId,
      branchId,
      sort,
      page,
      pageSize: 10,
      viewer: { id: admin.id, role: admin.role },
    }),
    getCustomerSelectOptions(),
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-foreground">
            Project Directory
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Create projects, assign team members, track deadlines, and monitor
            task completion progress.
          </p>
        </div>

        <Link
          href="/admin/projects/new"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm shadow-primary/10 transition-all hover:-translate-y-0.5 hover:opacity-95"
        >
          <FolderPlus className="h-4 w-4" aria-hidden="true" />
          Create Project
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Total Projects
            </p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">
              {stats.total}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-accent">
            <FolderKanban className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Active
            </p>
            <p className="mt-1 text-2xl font-extrabold text-accent">
              {stats.active}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-accent">
            <PlayCircle className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Completed
            </p>
            <p className="mt-1 text-2xl font-extrabold text-success">
              {stats.completed}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-success/12 text-success">
            <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Archived
            </p>
            <p className="mt-1 text-2xl font-extrabold text-foreground/85">
              {stats.archived}
            </p>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-secondary text-muted-foreground">
            <Archive className="h-5 w-5" aria-hidden="true" />
          </div>
        </div>
      </div>

      <ProjectDirectoryClient
        projects={directory.projects}
        customers={customers}
        totalCount={directory.totalCount}
        totalPages={directory.totalPages}
        currentPage={directory.currentPage}
        initialQuery={q}
        initialStatus={status}
        initialCustomerId={customerId}
        initialBranchId={branchId}
        initialSort={sort}
      />
    </div>
  );
}

export default function AdminProjectsPage({
  searchParams,
}: {
  searchParams: Promise<ProjectsSearchParams>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-16 animate-pulse rounded-2xl bg-secondary" />
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
            <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
          </div>
          <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <ProjectsDirectoryContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
