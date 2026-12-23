import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getCustomerSelectOptions } from "@/lib/customers";
import { listActivityHistory } from "@/lib/history";
import { prisma } from "@/lib/prisma";
import { HistoryTimelineClient } from "@/components/history/HistoryTimelineClient";

export const metadata: Metadata = {
  title: "My History — Employee | ProjectFlow",
  description:
    "View your activity history and updates across authorized customers, branches, projects, and tasks.",
};

interface HistorySearchParams {
  q?: string;
  customerId?: string;
  branchId?: string;
  projectId?: string;
  category?: string;
  page?: string;
}

async function EmployeeHistoryContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<HistorySearchParams>;
}) {
  const employee = await requireRole(Role.EMPLOYEE);
  const params = await searchParamsPromise;

  const q = params.q?.trim() ?? "";
  const customerId = params.customerId?.trim() || "all";
  const branchId = params.branchId?.trim() || "all";
  const projectId = params.projectId?.trim() || "all";
  const category = params.category?.trim() || "all";
  const page = Number(params.page) || 1;
  const viewer = { id: employee.id, role: employee.role };

  const [history, customers, projects] = await Promise.all([
    listActivityHistory({
      viewer,
      q,
      customerId,
      branchId,
      projectId,
      category,
      page,
      pageSize: 20,
    }),
    getCustomerSelectOptions(null, viewer),
    prisma.project.findMany({
      where: {
        OR: [
          { members: { some: { userId: employee.id } } },
          { tasks: { some: { assigneeId: employee.id } } },
        ],
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, customerId: true, branchId: true },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          My History
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Activity log for your actions and permitted customers, branches,
          projects, and tasks.
        </p>
      </div>

      <HistoryTimelineClient
        role={employee.role}
        entries={history.entries}
        categories={history.categories}
        customers={customers}
        projects={projects}
        totalCount={history.totalCount}
        totalPages={history.totalPages}
        currentPage={history.currentPage}
        initialQuery={q}
        initialCustomerId={customerId}
        initialBranchId={branchId}
        initialProjectId={projectId}
        initialCategory={category}
      />
    </div>
  );
}

export default function EmployeeHistoryPage({
  searchParams,
}: {
  searchParams: Promise<HistorySearchParams>;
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
      <EmployeeHistoryContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
