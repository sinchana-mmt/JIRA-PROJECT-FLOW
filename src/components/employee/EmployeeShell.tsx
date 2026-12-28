"use client";

import { useState, type ReactNode } from "react";
import { EmployeeSidebar } from "@/components/employee/EmployeeSidebar";
import {
  EmployeeHeader,
  type EmployeeUserSummary,
} from "@/components/employee/EmployeeHeader";
import type { HeaderNotificationsData } from "@/lib/notifications-types";

interface EmployeeShellProps {
  user: EmployeeUserSummary;
  notifications: HeaderNotificationsData;
  issueFlowUrl: string;
  children: ReactNode;
}

/**
 * Coordinates the collapsible sidebar, mobile drawer, and sticky top header
 * across all /employee routes.
 */
export function EmployeeShell({
  user,
  notifications,
  issueFlowUrl,
  children,
}: EmployeeShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <EmployeeSidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        issueFlowUrl={issueFlowUrl}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <EmployeeHeader
          user={user}
          notifications={notifications}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
