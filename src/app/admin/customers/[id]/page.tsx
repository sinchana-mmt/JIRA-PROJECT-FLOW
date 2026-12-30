import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getCustomerById } from "@/lib/customers";
import { listCustomerShareLinks } from "@/lib/issueflow";
import { prisma } from "@/lib/prisma";
import { CustomerDashboardView } from "@/components/customers/CustomerDashboardView";

export const metadata: Metadata = {
  title: "Customer Dashboard — Admin | ProjectFlow",
  description:
    "View complete customer profile, office branches, projects, tasks, issues, bugs, tickets, and activity.",
};

async function CustomerDetailContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await requireRole(Role.ADMIN);
  const { id } = await paramsPromise;

  const [detail, customerRecord, customerIssuesCount, shareLinks] =
    await Promise.all([
      getCustomerById(id),
      prisma.customer.findUnique({
        where: { id },
        select: { issueKey: true },
      }),
      prisma.customerIssue.count({ where: { customerId: id } }),
      listCustomerShareLinks(id),
    ]);

  if (!detail) {
    notFound();
  }

  return (
    <CustomerDashboardView
      detail={detail}
      mode="admin"
      issueFlowMeta={{
        issueKey: customerRecord?.issueKey ?? null,
        canEditIssueKey: customerIssuesCount === 0,
        customerIssuesCount,
        shareLinks: shareLinks.map((link) => ({
          id: link.id,
          permission: link.permission,
          expiresAt: link.expiresAt ? link.expiresAt.toISOString() : null,
          revokedAt: link.revokedAt ? link.revokedAt.toISOString() : null,
          isExpired: link.isExpired,
          hasAccessCode: Boolean(link.accessCodeHash),
          createdAt: link.createdAt.toISOString(),
          createdByName:
            link.createdBy?.name ?? link.createdBy?.email ?? null,
          recipients: link.recipients,
        })),
      }}
    />
  );
}

export default function AdminCustomerDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-96 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <CustomerDetailContent paramsPromise={params} />
    </Suspense>
  );
}
