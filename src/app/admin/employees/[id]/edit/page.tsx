import { Suspense } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getEmployeeById } from "@/lib/employees";
import { EmployeeForm } from "@/components/admin/employees/EmployeeForm";

export const metadata: Metadata = {
  title: "Edit Employee — Admin | ProjectFlow",
  description: "Edit employee profile details and account activation status.",
};

async function EditEmployeeContent({
  paramsPromise,
}: {
  paramsPromise: Promise<{ id: string }>;
}) {
  await requireRole(Role.ADMIN);
  const { id } = await paramsPromise;

  const detail = await getEmployeeById(id);
  if (!detail) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-3xl">
      <EmployeeForm
        mode="edit"
        initialData={{
          id: detail.employee.id,
          employeeId: detail.employee.employeeId ?? "",
          name: detail.employee.name ?? "",
          email: detail.employee.email,
          phone: detail.employee.phone ?? "",
          department: detail.employee.department ?? "",
          designation: detail.employee.designation ?? "",
          joiningDate: detail.employee.joiningDate
            ? detail.employee.joiningDate.toISOString().slice(0, 10)
            : "",
          image: detail.employee.image ?? "",
          isActive: detail.employee.isActive,
        }}
      />
    </div>
  );
}

export default function EditEmployeePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl h-96 animate-pulse rounded-2xl bg-secondary" />
      }
    >
      <EditEmployeeContent paramsPromise={params} />
    </Suspense>
  );
}
