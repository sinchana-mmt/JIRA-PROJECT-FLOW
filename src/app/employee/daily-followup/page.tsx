import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getEmployeeDailyFollowUpWorkspace } from "@/lib/daily-followup";
import { getStorageStatus } from "@/lib/storage";
import { EmployeeDailyFollowUpClient } from "@/components/employee/EmployeeDailyFollowUpClient";

export const metadata: Metadata = {
  title: "Daily Follow-up — Employee | ProjectFlow",
  description:
    "Submit daily work documentation, blockers, follow-ups, and supporting attachments.",
};

async function EmployeeDailyFollowUpContent({
  searchParams,
}: {
  searchParams: Promise<{ entry?: string }>;
}) {
  const employee = await requireRole(Role.EMPLOYEE);
  const resolved = await searchParams;
  const [workspace, storageStatus] = await Promise.all([
    getEmployeeDailyFollowUpWorkspace(employee.id),
    Promise.resolve(getStorageStatus()),
  ]);

  return (
    <div className="mx-auto max-w-5xl">
      <EmployeeDailyFollowUpClient
        employee={{
          id: employee.id,
          name: employee.name,
          email: employee.email,
        }}
        todayIso={workspace.todayIso}
        allowBackdatedFollowups={workspace.allowBackdatedFollowups}
        projects={workspace.projects}
        tasks={workspace.tasks}
        entries={workspace.entries}
        storageStatus={storageStatus}
        initialEntryId={resolved.entry ?? null}
      />
    </div>
  );
}

export default function EmployeeDailyFollowUpPage({
  searchParams,
}: {
  searchParams: Promise<{ entry?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl space-y-4">
          <div className="h-96 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-48 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <EmployeeDailyFollowUpContent searchParams={searchParams} />
    </Suspense>
  );
}
