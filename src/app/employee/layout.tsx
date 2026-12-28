import { Suspense, type ReactNode } from "react";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getIssueFlowUrl } from "@/lib/env";
import { getHeaderNotifications } from "@/lib/notifications";
import { EmployeeShell } from "@/components/employee/EmployeeShell";

async function EmployeeLayoutGuard({ children }: { children: ReactNode }) {
  const employee = await requireRole(Role.EMPLOYEE);
  const notifications = await getHeaderNotifications(employee.id);
  const issueFlowUrl = getIssueFlowUrl();

  return (
    <EmployeeShell
      user={{
        id: employee.id,
        name: employee.name,
        email: employee.email,
        image: employee.image,
        role: employee.role,
      }}
      notifications={notifications}
      issueFlowUrl={issueFlowUrl}
    >
      {children}
    </EmployeeShell>
  );
}

export default function EmployeeLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background text-sm font-medium text-muted-foreground">
          Loading ProjectFlow Employee Workspace...
        </div>
      }
    >
      <EmployeeLayoutGuard>{children}</EmployeeLayoutGuard>
    </Suspense>
  );
}
