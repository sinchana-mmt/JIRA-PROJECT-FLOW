import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getCustomerById } from "@/lib/customers";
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

  const detail = await getCustomerById(id);
  if (!detail) {
    notFound();
  }

  return <CustomerDashboardView detail={detail} mode="admin" />;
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
