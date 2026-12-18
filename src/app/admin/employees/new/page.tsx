import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { EmployeeForm } from "@/components/admin/employees/EmployeeForm";

export const metadata: Metadata = {
  title: "Add Employee — Admin | ProjectFlow",
  description: "Invite or provision a new ProjectFlow employee account.",
};

async function AddEmployeeContent() {
  await requireRole(Role.ADMIN);

  return (
    <div className="mx-auto max-w-3xl">
      <EmployeeForm mode="create" />
    </div>
  );
}

export default function NewEmployeePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl h-96 animate-pulse rounded-2xl bg-secondary" />
      }
    >
      <AddEmployeeContent />
    </Suspense>
  );
}
