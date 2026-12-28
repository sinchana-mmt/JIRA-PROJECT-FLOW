
"use client";

import { useState, type ReactNode } from "react";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import {
  AdminHeader,
  type AdminUserSummary,
} from "@/components/admin/AdminHeader";
import type { HeaderNotificationsData } from "@/lib/notifications-types";

interface AdminShellProps {
  user: AdminUserSummary;
  notifications: HeaderNotificationsData;
  issueFlowUrl: string;
  children: ReactNode;
}

/**
 * Coordinates the collapsible desktop sidebar, mobile navigation drawer,
 * and sticky top header for the Admin Dashboard workspace.
 */
export function AdminShell({
  user,
  notifications,
  issueFlowUrl,
  children,
}: AdminShellProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <AdminSidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        issueFlowUrl={issueFlowUrl}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <AdminHeader
          user={user}
          notifications={notifications}
          onOpenMobileMenu={() => setMobileOpen(true)}
        />
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
