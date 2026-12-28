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
  ExternalLink,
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
  external?: boolean;
}

export const EMPLOYEE_NAV_ITEMS: readonly EmployeeNavItem[] = [
  { label: "Dashboard", href: "/employee", icon: LayoutDashboard },
  { label: "Customers", href: "/employee/customers", icon: Building2 },
  { label: "My Projects", href: "/employee/projects", icon: FolderKanban },
  { label: "My Tasks", href: "/employee/tasks", icon: CheckSquare },
  { label: "Issues & Follow-ups", href: "/employee/issues", icon: AlertOctagon },
  { label: "IssueFlow", href: "#issueflow", icon: Globe, external: true },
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
  issueFlowUrl: string;
}

/**
 * Collapsible desktop sidebar and mobile drawer for the /employee portal.
 */
export function EmployeeSidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  issueFlowUrl,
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
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-xs font-bold text-white shadow-sm"
            >
              PF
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

              if (item.external) {
                return (
                  <li key={item.label}>
                    <a
                      href={issueFlowUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={isMobile ? onCloseMobile : undefined}
                      title={isCompact ? item.label : undefined}
                      className={`group flex items-center justify-between rounded-xl border border-transparent px-3 py-2.5 text-sm font-medium text-muted-foreground transition-all duration-150 hover:bg-secondary hover:text-foreground ${
                        isCompact ? "justify-center px-2" : ""
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon
                          className="h-4.5 w-4.5 shrink-0 text-muted-foreground/80 group-hover:text-foreground"
                          aria-hidden="true"
                        />
                        {!isCompact && <span className="truncate">{item.label}</span>}
                      </span>
                      {!isCompact && (
                        <ExternalLink
                          className="h-3.5 w-3.5 shrink-0 text-muted-foreground/70 group-hover:text-foreground"
                          aria-hidden="true"
                        />
                      )}
                    </a>
                  </li>
                );
              }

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
