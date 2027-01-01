"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Building2,
  FolderKanban,
  CheckSquare,
  AlertOctagon,
  History,
  ListTodo,
  ClipboardList,
  BarChart3,
  Bell,
  User,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Globe,
  X,
  type LucideIcon,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { logoutAction } from "@/app/actions/auth";

export interface EmployeeNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

export const EMPLOYEE_NAV_ITEMS: readonly EmployeeNavItem[] = [
  { label: "Dashboard", href: "/employee", icon: LayoutDashboard },
  { label: "Customers", href: "/employee/customers", icon: Building2 },
  { label: "My Projects", href: "/employee/projects", icon: FolderKanban },
  { label: "My Tasks", href: "/employee/tasks", icon: CheckSquare },
  { label: "Issues & Follow-ups", href: "/employee/issues", icon: AlertOctagon },
  { label: "IssueFlow", href: "/employee/issueflow", icon: Globe },
  { label: "My History", href: "/employee/history", icon: History },
  { label: "Notifications", href: "/employee/notifications", icon: Bell },
  { label: "My To-Do", href: "/employee/todo", icon: ListTodo },
  { label: "Daily Follow-up", href: "/employee/daily-followup", icon: ClipboardList },
  { label: "My Workload", href: "/employee/reports", icon: BarChart3 },
  { label: "Profile", href: "/employee/profile", icon: User },
];

interface EmployeeSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

/**
 * Collapsible desktop sidebar and mobile drawer for the /employee portal.
 */
export function EmployeeSidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
}: EmployeeSidebarProps) {
  const pathname = usePathname();

  const isRouteActive = (href: string) =>
    href === "/employee" ? pathname === "/employee" : pathname.startsWith(href);

  const renderNavContent = (isMobile: boolean) => {
    const isCompact = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col bg-white">
        <div
          className={`flex h-16 items-center border-b border-border px-4 ${
            isCompact ? "justify-center" : "justify-between"
          }`}
        >
          {isCompact ? (
            <Link
              href="/employee"
              aria-label="ProjectFlow Employee Dashboard"
              className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl border border-border bg-white p-0.5 shadow-xs"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/logo.jpg"
                alt="Mysore Minds logo"
                className="h-full w-full object-contain"
              />
            </Link>
          ) : (
            <BrandLogo href="/employee" size="sm" />
          )}

          {isMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close sidebar menu"
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="hidden lg:inline-flex rounded-lg border border-border p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              {collapsed ? (
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              ) : (
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        <nav aria-label="Employee Navigation" className="flex-1 overflow-y-auto p-3">
          <ul className="space-y-1">
            {EMPLOYEE_NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isRouteActive(item.href);

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={isMobile ? onCloseMobile : undefined}
                    title={isCompact ? item.label : undefined}
                    className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                      active
                        ? "border border-accent/45 bg-accent/15 font-semibold text-foreground shadow-2xs"
                        : "border border-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
                    } ${isCompact ? "justify-center px-2" : ""}`}
                  >
                    <Icon
                      className={`h-4.5 w-4.5 shrink-0 ${
                        active
                          ? "text-accent"
                          : "text-muted-foreground/80 group-hover:text-foreground"
                      }`}
                      aria-hidden="true"
                    />
                    {!isCompact && <span className="truncate">{item.label}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="border-t border-border p-3">
          <form action={logoutAction}>
            <button
              type="submit"
              title={isCompact ? "Logout" : undefined}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:bg-destructive/12 hover:text-destructive ${
                isCompact ? "justify-center px-2" : ""
              }`}
            >
              <LogOut className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
              {!isCompact && <span>Logout</span>}
            </button>
          </form>
        </div>
      </div>
    );
  };

  return (
    <>
      <aside
        className={`hidden lg:flex lg:shrink-0 lg:flex-col border-r border-border bg-white transition-all duration-200 ${
          collapsed ? "lg:w-20" : "lg:w-64"
        }`}
      >
        {renderNavContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-primary/50 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-border bg-white shadow-2xl">
            {renderNavContent(true)}
          </aside>
        </div>
      )}
    </>
  );
}
