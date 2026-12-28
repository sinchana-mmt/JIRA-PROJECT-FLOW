import { Suspense, type ReactNode } from "react";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getIssueFlowUrl } from "@/lib/env";
import { getHeaderNotifications } from "@/lib/notifications";
import { AdminShell } from "@/components/admin/AdminShell";

async function AdminLayoutGuard({ children }: { children: ReactNode }) {
  const admin = await requireRole(Role.ADMIN);
  const notifications = await getHeaderNotifications(admin.id);
  const issueFlowUrl = getIssueFlowUrl();

  return (
    <AdminShell
      user={{
        id: admin.id,
        name: admin.name,
        email: admin.email,
        image: admin.image,
        role: admin.role,
      }}
      notifications={notifications}
      issueFlowUrl={issueFlowUrl}
    >
      {children}
    </AdminShell>
  );
}

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm font-medium text-muted-foreground">
          Loading ProjectFlow Admin Workspace...
        </div>
      }
    >
      <AdminLayoutGuard>{children}</AdminLayoutGuard>
    </Suspense>
  );
}
