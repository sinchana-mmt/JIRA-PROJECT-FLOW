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
  title: "New Ticket or Bug — Admin | ProjectFlow",
};

async function AdminNewIssueContent({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{
    view?: string;
    customerId?: string;
    branchId?: string;
    projectId?: string;
  }>;
}) {
  const admin = await requireRole(Role.ADMIN);
  const params = await searchParamsPromise;
  const storageStatus = getStorageStatus();

  if (params.view === "bugs") {
    const bugOptions = await getBugFormOptions({ id: admin.id, role: admin.role });
    return (
      <div className="mx-auto max-w-3xl">
        <BugSubmissionForm
          role={admin.role}
          reporterLabel={admin.name ?? admin.email}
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

  const options = await getIssueFormOptions({ id: admin.id, role: admin.role });
  return (
    <div className="mx-auto max-w-3xl">
      <IssueSubmissionForm
        role={admin.role}
        reporterLabel={admin.name ?? admin.email}
        options={options}
        storageStatus={storageStatus}
        defaultCustomerId={params.customerId ?? ""}
        defaultBranchId={params.branchId ?? ""}
        defaultProjectId={params.projectId ?? ""}
      />
    </div>
  );
}

export default function AdminNewIssuePage({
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
      <AdminNewIssueContent searchParamsPromise={searchParams} />
    </Suspense>
  );
}
