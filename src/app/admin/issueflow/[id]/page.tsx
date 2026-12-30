import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getCustomerIssueById, getIssueFlowFormOptions } from "@/lib/issueflow";
import { IssueFlowDetailClient } from "@/components/issueflow/IssueFlowDetailClient";

export const metadata: Metadata = {
  title: "IssueFlow Issue — Admin | ProjectFlow",
};

async function AdminIssueFlowDetailContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  const admin = await requireRole(Role.ADMIN);
  const { id } = await paramsPromise;
  const [issue, options] = await Promise.all([
    getCustomerIssueById(id),
    getIssueFlowFormOptions(),
  ]);

  if (!issue) {
    notFound();
  }

  return (
    <IssueFlowDetailClient
      role={admin.role}
      currentUserId={admin.id}
      timeZone={options.timeZone}
      employees={options.employees}
      issue={{
        id: issue.id,
        key: issue.key,
        title: issue.title,
        description: issue.description,
        status: issue.status,
        priority: issue.priority,
        reporterName: issue.reporterName,
        reportedAt: issue.reportedAt.toISOString(),
        dueDate: issue.dueDate ? issue.dueDate.toISOString().slice(0, 10) : null,
        closedAt: issue.closedAt ? issue.closedAt.toISOString() : null,
        archivedAt: issue.archivedAt ? issue.archivedAt.toISOString() : null,
        updatedAt: issue.updatedAt.toISOString(),
        customer: issue.customer,
        branch: issue.branch,
        assignee: issue.assignee,
        escalatedTo: issue.escalatedTo,
        comments: issue.comments.map((c) => ({
          id: c.id,
          authorId: c.authorId,
          authorName: c.authorName,
          body: c.body,
          internal: c.internal,
          shareLinkId: c.shareLinkId,
          createdAt: c.createdAt.toISOString(),
        })),
        attachments: issue.attachments.map((a) => ({
          id: a.id,
          fileName: a.fileName,
          sizeBytes: a.sizeBytes,
          uploadedById: a.uploadedById,
          uploadedByName: a.uploadedByName,
          shareLinkId: a.shareLinkId,
          shareable: a.shareable,
          createdAt: a.createdAt.toISOString(),
        })),
        activities: issue.activities.map((act) => ({
          id: act.id,
          actorName: act.actorName,
          action: act.action,
          field: act.field,
          oldValue: act.oldValue,
          newValue: act.newValue,
          createdAt: act.createdAt.toISOString(),
        })),
        assignments: issue.assignments.map((row) => ({
          id: row.id,
          actorName: row.actorName,
          fromName: row.fromUser?.name || row.fromUser?.email || "Unassigned",
          toName: row.toUser?.name || row.toUser?.email || "Unassigned",
          createdAt: row.createdAt.toISOString(),
        })),
        escalations: issue.escalations.map((row) => ({
          id: row.id,
          actorName: row.actorName,
          fromName: row.fromUser?.name || row.fromUser?.email || "Nobody",
          toName: row.toName || row.toUser?.name || "Removed",
          reason: row.reason,
          createdAt: row.createdAt.toISOString(),
        })),
      }}
    />
  );
}

export default function AdminIssueFlowDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={<div className="h-64 animate-pulse rounded-2xl bg-secondary" />}
    >
      <AdminIssueFlowDetailContent paramsPromise={params} />
    </Suspense>
  );
}
