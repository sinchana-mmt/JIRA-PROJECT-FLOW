import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IssueKind, Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getIssueById, getIssueKindById } from "@/lib/issues";
import { getBugById } from "@/lib/bugs";
import { getStorageStatus } from "@/lib/storage";
import { IssueDetailClient } from "@/components/issues/IssueDetailClient";
import { BugDetailClient } from "@/components/issues/BugDetailClient";

export const metadata: Metadata = {
  title: "Issue Details — Employee | ProjectFlow",
};

async function EmployeeIssueDetailContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  const employee = await requireRole(Role.EMPLOYEE);
  const { id } = await paramsPromise;

  const kind = await getIssueKindById(id);
  if (!kind) {
    notFound();
  }

  const storageStatus = getStorageStatus();

  if (kind === IssueKind.BUG) {
    const bugDetail = await getBugById(id, {
      id: employee.id,
      role: employee.role,
    });
    if (!bugDetail) {
      notFound();
    }
    return (
      <BugDetailClient
        role={employee.role}
        currentUserId={employee.id}
        detail={bugDetail}
        storageStatus={storageStatus}
      />
    );
  }

  const detail = await getIssueById(id, {
    id: employee.id,
    role: employee.role,
    departmentId: employee.departmentId,
  });

  if (!detail) {
    notFound();
  }

  return (
    <IssueDetailClient
      role={employee.role}
      currentUserId={employee.id}
      detail={detail}
      departments={[]}
      employees={[]}
      storageStatus={storageStatus}
    />
  );
}

export default function EmployeeIssueDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <EmployeeIssueDetailContent paramsPromise={params} />
    </Suspense>
  );
}
