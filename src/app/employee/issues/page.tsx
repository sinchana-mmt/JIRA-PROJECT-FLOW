import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { IssuePriority, IssueStatus, IssueType, Role } from "@prisma/client";
import {
  AlertOctagon,
  AlertTriangle,
  Bug,
  Building2,
  CheckCircle2,
  Clock,
  Loader2,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getExternalSystemPublicStatus } from "@/lib/env";
import {
  getIssueFormOptions,
  getIssueStatsSummary,
  listIssues,
  type IssuePriorityFilter,
  type IssueScope,
  type IssueStatusFilter,
  type IssueTypeFilter,
} from "@/lib/issues";
import {
  getBugFormOptions,
  getBugStatsSummary,
  listBugs,
  type BugPriorityFilter,
  type BugStatusFilter,
} from "@/lib/bugs";
import { BUG_STATUS_VALUES } from "@/lib/validations/bug";
import { IssueDirectoryClient } from "@/components/issues/IssueDirectoryClient";
import { BugDirectoryClient } from "@/components/issues/BugDirectoryClient";
import { ExternalIssueSystemCard } from "@/components/issues/ExternalIssueSystemCard";

export const metadata: Metadata = {
  title: "Issues & Follow-ups — Employee | ProjectFlow",
  description:
    "Raise department tickets or report and review project bugs with your project team.",
};

interface IssueSearchParams {
  view?: string;
  scope?: string;
  q?: string;
  type?: string;
  priority?: string;
  status?: string;
  customerId?: string;
  branchId?: string;
  projectId?: string;
  page?: string;
}

const VALID_TYPES = new Set<string>([
  "BLOCKER",
  "TECHNICAL_ISSUE",
  "TASK_DELAY",
  "REQUIREMENT_CLARIFICATION",
  "FOLLOW_UP",
  "OTHER",
]);
const VALID_PRIORITIES = new Set<string>(["LOW", "MEDIUM", "HIGH", "CRITICAL"]);
const VALID_STATUSES = new Set<string>([
  "OPEN",
  "ASSIGNED",
  "IN_PROGRESS",
  "WAITING_FOR_EMPLOYEE",
  "RESOLVED",
  "CLOSED",
]);

const VALID_BUG_STATUSES = new Set<string>(BUG_STATUS_VALUES);

async function EmployeeIssuesContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<IssueSearchParams>;
}) {
  const employee = await requireRole(Role.EMPLOYEE);
  const params = await searchParamsPromise;

  const activeView = params.view === "bugs" ? "bugs" : "tickets";
  const q = params.q?.trim() ?? "";
  const customerId = params.customerId?.trim() || "all";
  const branchId = params.branchId?.trim() || "all";
  const projectId = params.projectId?.trim() || "all";
  const parsedPage = Number.parseInt(params.page ?? "1", 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const viewer = {
    id: employee.id,
    role: employee.role,
    departmentId: employee.departmentId,
  };
  const externalStatus = getExternalSystemPublicStatus();

  const viewHeader = (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Issues &amp; Follow-ups —{" "}
          {activeView === "bugs" ? "Project Bugs" : "Ticket Management"}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {activeView === "bugs"
            ? "Collaborate on bugs within your assigned projects, track fix progress, and peer-review submissions."
            : "Raise support or blocker tickets to the appropriate department and manage tickets assigned to your department."}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {activeView === "tickets" && employee.departmentName && (
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3.5 py-2 text-xs font-semibold text-foreground shadow-2xs">
            <Building2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            My Department: {employee.departmentName}
          </span>
        )}

        <div
          role="tablist"
          aria-label="Issues and Follow-ups views"
          className="inline-flex rounded-xl border border-border bg-white p-1 shadow-2xs"
        >
          <Link
            href="/employee/issues"
            role="tab"
            aria-selected={activeView === "tickets"}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeView === "tickets"
                ? "bg-primary text-white shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Ticket className="h-3.5 w-3.5" aria-hidden="true" />
            Tickets
          </Link>
          <Link
            href="/employee/issues?view=bugs"
            role="tab"
            aria-selected={activeView === "bugs"}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeView === "bugs"
                ? "bg-primary text-white shadow-2xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Bug className="h-3.5 w-3.5" aria-hidden="true" />
            Bugs
          </Link>
        </div>
      </div>
    </div>
  );

  if (activeView === "bugs") {
    const bugPriority: BugPriorityFilter =
      params.priority && VALID_PRIORITIES.has(params.priority)
        ? (params.priority as IssuePriority)
        : "all";
    const bugStatus: BugStatusFilter =
      params.status && VALID_BUG_STATUSES.has(params.status)
        ? (params.status as BugStatusFilter)
        : "all";

    const [bugStats, bugDirectory, bugFormOptions] = await Promise.all([
      getBugStatsSummary({ id: employee.id, role: employee.role }),
      listBugs({
        viewer: { id: employee.id, role: employee.role },
        q,
        customerId,
        branchId,
        projectId,
        priority: bugPriority,
        status: bugStatus,
        page,
        pageSize: 10,
      }),
      getBugFormOptions({ id: employee.id, role: employee.role }),
    ]);

    return (
      <div className="space-y-6">
        {viewHeader}

        <ExternalIssueSystemCard role={employee.role} status={externalStatus} />

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">
                Project Bugs
              </p>
              <p className="mt-1 text-2xl font-extrabold text-foreground">
                {bugStats.total}
              </p>
            </div>
            <Bug className="h-5 w-5 text-accent" aria-hidden="true" />
          </div>
          <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">
                Open / In Progress
              </p>
              <p className="mt-1 text-2xl font-extrabold text-foreground">
                {bugStats.open + bugStats.inProgress}
              </p>
            </div>
            <Clock className="h-5 w-5 text-warning" aria-hidden="true" />
          </div>
          <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">
                Ready for Review
              </p>
              <p className="mt-1 text-2xl font-extrabold text-foreground">
                {bugStats.readyForReview}
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 text-accent" aria-hidden="true" />
          </div>
          <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">
                Critical Open
              </p>
              <p className="mt-1 text-2xl font-extrabold text-destructive">
                {bugStats.critical}
              </p>
            </div>
            <AlertTriangle
              className="h-5 w-5 text-destructive"
              aria-hidden="true"
            />
          </div>
          <div className="col-span-2 flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs lg:col-span-1">
            <div>
              <p className="text-xs font-semibold text-muted-foreground">
                Verified / Closed
              </p>
              <p className="mt-1 text-2xl font-extrabold text-success">
                {bugStats.verified + bugStats.closed}
              </p>
            </div>
            <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
          </div>
        </div>

        <BugDirectoryClient
          role={employee.role}
          bugs={bugDirectory.bugs}
          totalCount={bugDirectory.totalCount}
          totalPages={bugDirectory.totalPages}
          currentPage={bugDirectory.currentPage}
          customers={bugFormOptions.customers}
          projects={bugFormOptions.projects.map((p) => ({
            id: p.id,
            name: p.name,
            customerId: p.customerId,
            branchId: p.branchId,
          }))}
          initialQuery={q}
          initialCustomerId={customerId}
          initialBranchId={branchId}
          initialProjectId={projectId}
          initialPriority={bugPriority}
          initialStatus={bugStatus}
        />
      </div>
    );
  }

  const scope: IssueScope =
    params.scope === "mine" || params.scope === "department"
      ? params.scope
      : "all";
  const issueType: IssueTypeFilter =
    params.type && VALID_TYPES.has(params.type)
      ? (params.type as IssueType)
      : "all";
  const priority: IssuePriorityFilter =
    params.priority && VALID_PRIORITIES.has(params.priority)
      ? (params.priority as IssuePriority)
      : "all";
  const status: IssueStatusFilter =
    params.status && VALID_STATUSES.has(params.status)
      ? (params.status as IssueStatus)
      : "all";

  const [stats, directory, formOptions] = await Promise.all([
    getIssueStatsSummary(viewer),
    listIssues({
      viewer,
      scope,
      q,
      issueType,
      priority,
      status,
      customerId,
      branchId,
      projectId,
      page,
      pageSize: 10,
    }),
    getIssueFormOptions(viewer),
  ]);

  return (
    <div className="space-y-6">
      {viewHeader}

      <ExternalIssueSystemCard role={employee.role} status={externalStatus} />

      {/* Summary Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">
              Accessible Tickets
            </p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">
              {stats.total}
            </p>
          </div>
          <AlertOctagon className="h-5 w-5 text-accent" aria-hidden="true" />
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">
              Open / Assigned
            </p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">
              {stats.openCount}
            </p>
          </div>
          <Clock className="h-5 w-5 text-warning" aria-hidden="true" />
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">
              Waiting for Response
            </p>
            <p className="mt-1 text-2xl font-extrabold text-foreground">
              {stats.waitingCount}
            </p>
          </div>
          <Loader2 className="h-5 w-5 text-accent" aria-hidden="true" />
        </div>
        <div className="flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">
              Critical Open
            </p>
            <p className="mt-1 text-2xl font-extrabold text-destructive">
              {stats.criticalCount}
            </p>
          </div>
          <AlertTriangle
            className="h-5 w-5 text-destructive"
            aria-hidden="true"
          />
        </div>
        <div className="col-span-2 flex items-center justify-between rounded-2xl border border-border bg-white p-4 shadow-xs lg:col-span-1">
          <div>
            <p className="text-xs font-semibold text-muted-foreground">
              Resolved / Closed
            </p>
            <p className="mt-1 text-2xl font-extrabold text-success">
              {stats.resolvedCount}
            </p>
          </div>
          <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
        </div>
      </div>

      <IssueDirectoryClient
        role={employee.role}
        issues={directory.issues}
        totalCount={directory.totalCount}
        totalPages={directory.totalPages}
        currentPage={directory.currentPage}
        departments={formOptions.departments}
        customers={formOptions.customers}
        projects={formOptions.projects}
        employees={[]}
        hasEmployeeDepartment={Boolean(employee.departmentId)}
        initialScope={scope}
        initialQuery={q}
        initialType={issueType}
        initialPriority={priority}
        initialStatus={status}
        initialDepartmentId="all"
        initialCustomerId={customerId}
        initialBranchId={branchId}
        initialProjectId={projectId}
        initialAssignedToId="all"
      />
    </div>
  );
}

export default function EmployeeIssuesPage({
  searchParams,
}: {
  searchParams: Promise<IssueSearchParams>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <EmployeeIssuesContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
