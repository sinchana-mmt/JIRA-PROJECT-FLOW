import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getIssueFormOptions } from "@/lib/issues";
import { getBugFormOptions } from "@/lib/bugs";
import { getStorageStatus } from "@/lib/storage";
import { IssueSubmissionForm } from "@/components/issues/IssueSubmissionForm";
import { BugSubmissionForm } from "@/components/issues/BugSubmissionForm";

export const metadata: Metadata = {
  title: "New Ticket or Bug — Employee | ProjectFlow",
};

async function EmployeeNewIssueContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{
    view?: string;
    customerId?: string;
    branchId?: string;
    projectId?: string;
  }>;
}) {
  const employee = await requireRole(Role.EMPLOYEE);
  const params = await searchParamsPromise;
  const storageStatus = getStorageStatus();

  if (params.view === "bugs") {
    const bugOptions = await getBugFormOptions({
      id: employee.id,
      role: employee.role,
    });
    return (
      <div className="mx-auto max-w-3xl">
        <BugSubmissionForm
          role={employee.role}
          reporterLabel={employee.name ?? employee.email}
          customers={bugOptions.customers}
          projects={bugOptions.projects}
          storageStatus={storageStatus}
          defaultCustomerId={params.customerId ?? ""}
          defaultBranchId={params.branchId ?? ""}
          defaultProjectId={params.projectId ?? ""}
        />
      </div>
    );
  }

  const options = await getIssueFormOptions({
    id: employee.id,
    role: employee.role,
  });

  return (
    <div className="mx-auto max-w-3xl">
      <IssueSubmissionForm
        role={employee.role}
        reporterLabel={employee.name ?? employee.email}
        options={options}
        storageStatus={storageStatus}
        defaultCustomerId={params.customerId ?? ""}
        defaultBranchId={params.branchId ?? ""}
        defaultProjectId={params.projectId ?? ""}
      />
    </div>
  );
}

export default function EmployeeNewIssuePage({
  searchParams,
}: {
  searchParams: Promise<{
    view?: string;
    customerId?: string;
    branchId?: string;
    projectId?: string;
  }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-96 max-w-3xl animate-pulse rounded-2xl bg-secondary" />
      }
    >
      <EmployeeNewIssueContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
