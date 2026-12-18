import { Suspense } from "react";
import type { Metadata } from "next";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { listUserNotifications } from "@/lib/notifications";
import { NotificationsPageClient } from "@/components/notifications/NotificationsPageClient";

export const metadata: Metadata = {
  title: "Notifications — Employee | ProjectFlow",
};

async function EmployeeNotificationsContent({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; page?: string }>;
}) {
  const employee = await requireRole(Role.EMPLOYEE);
  const resolved = await searchParams;
  const filter = resolved.filter === "unread" ? "unread" : "all";
  const page = Math.max(1, Number(resolved.page ?? "1") || 1);

  const data = await listUserNotifications(employee.id, {
    filter,
    page,
    pageSize: 15,
  });

  return (
    <NotificationsPageClient
      role={Role.EMPLOYEE}
      items={data.items}
      total={data.total}
      unreadCount={data.unreadCount}
      filter={filter}
      page={data.page}
      totalPages={data.totalPages}
    />
  );
}

export default function EmployeeNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; page?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-24 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-64 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <EmployeeNotificationsContent searchParams={searchParams} />
    </Suspense>
  );
}
