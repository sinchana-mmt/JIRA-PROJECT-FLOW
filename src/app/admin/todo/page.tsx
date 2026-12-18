import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { listPersonalTodos } from "@/lib/employee-portal";
import { PersonalTodoClient } from "@/components/employee/PersonalTodoClient";

export const metadata: Metadata = {
  title: "My To-Do — Admin | ProjectFlow",
  description: "Manage your personal administrator reminders and checklist items.",
};

async function AdminTodoContent() {
  const admin = await requireRole(Role.ADMIN);
  const todos = await listPersonalTodos(admin.id);

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Personal To-Do List
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Keep track of your private administrative reminders separately from team tasks.
        </p>
      </div>

      <PersonalTodoClient todos={todos} />
    </div>
  );
}

export default function AdminTodoPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-64 max-w-4xl animate-pulse rounded-2xl bg-secondary" />
      }
    >
      <AdminTodoContent />
    </Suspense>
  );
}
