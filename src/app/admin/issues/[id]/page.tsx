import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { IssueKind, Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import {
  getIssueById,
  getIssueFormOptions,
  getIssueKindById,
} from "@/lib/issues";
import { getBugById } from "@/lib/bugs";
import { getStorageStatus } from "@/lib/storage";
import { IssueDetailClient } from "@/components/issues/IssueDetailClient";
import { BugDetailClient } from "@/components/issues/BugDetailClient";

export const metadata: Metadata = {
  title: "Issue Details — Admin | ProjectFlow",
};

async function AdminIssueDetailContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  const admin = await requireRole(Role.ADMIN);
  const { id } = await paramsPromise;
  const kind = await getIssueKindById(id);
  if (!kind) {
    notFound();
  }

  const storageStatus = getStorageStatus();

  if (kind === IssueKind.BUG) {
    const bugDetail = await getBugById(id, { id: admin.id, role: admin.role });
    if (!bugDetail) {
      notFound();
    }
    return (
      <BugDetailClient
        role={admin.role}
        currentUserId={admin.id}
        detail={bugDetail}
        storageStatus={storageStatus}
      />
    );
  }

  const [detail, formOptions] = await Promise.all([
    getIssueById(id, { id: admin.id, role: admin.role }),
    getIssueFormOptions({ id: admin.id, role: admin.role }),
  ]);

  if (!detail) {
    notFound();
  }

  return (
    <IssueDetailClient
      role={admin.role}
      currentUserId={admin.id}
      detail={detail}
      departments={formOptions.departments}
      employees={formOptions.employees}
      storageStatus={storageStatus}
    />
  );
}

export default function AdminIssueDetailPage({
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
      <AdminIssueDetailContent paramsPromise={params} />
    </Suspense>
  );
}
