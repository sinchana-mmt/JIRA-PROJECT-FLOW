import { Suspense, type ReactNode } from "react";
import { Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { getHeaderNotifications } from "@/lib/notifications";
import { EmployeeShell } from "@/components/employee/EmployeeShell";

async function EmployeeLayoutGuard({ children }: { children: ReactNode }) {
  const employee = await requireRole(Role.EMPLOYEE);
  const notifications = await getHeaderNotifications(employee.id);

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
