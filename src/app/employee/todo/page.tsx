import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { listPersonalTodos } from "@/lib/employee-portal";
import { PersonalTodoClient } from "@/components/employee/PersonalTodoClient";

export const metadata: Metadata = {
  title: "My To-Do — Employee | ProjectFlow",
  description: "Manage your personal checklist items separately from team tasks.",
};

async function EmployeeTodoContent() {
  const employee = await requireRole(Role.EMPLOYEE);
  const todos = await listPersonalTodos(employee.id);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Personal To-Do List
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Organize your personal reminders and checklist items privately.
        </p>
      </div>

      <PersonalTodoClient todos={todos} />
    </div>
  );
}

export default function EmployeeTodoPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-4xl h-64 animate-pulse rounded-2xl bg-secondary" />
      }
    >
      <EmployeeTodoContent />
    </Suspense>
  );
}
