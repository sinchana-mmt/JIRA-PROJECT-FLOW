import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getEmployeeReportsData } from "@/lib/reports";
import { EmployeeWorkloadClient } from "@/components/reports/EmployeeWorkloadClient";

export const metadata: Metadata = {
  title: "My Workload — Employee | ProjectFlow",
};

async function EmployeeWorkloadContent({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  const employee = await requireRole(Role.EMPLOYEE);
  const resolved = await searchParams;

  const data = await getEmployeeReportsData(
    employee.id,
    employee.name ?? employee.email,
    {
      range: resolved.range,
      from: resolved.from,
      to: resolved.to,
    },
  );

  return <EmployeeWorkloadClient data={data} />;
}

export default function EmployeeReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ range?: string; from?: string; to?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-28 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-72 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <EmployeeWorkloadContent searchParams={searchParams} />
    </Suspense>
  );
}
