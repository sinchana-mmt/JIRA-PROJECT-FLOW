"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  Building2,
  FolderKanban,
  CheckSquare,
  ClipboardList,
  AlertOctagon,
  ListTodo,
  History,
  Bell,
  BarChart3,
  Settings,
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

export interface AdminNavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  badge?: string;
  external?: boolean;
}

export const ADMIN_NAV_ITEMS: readonly AdminNavItem[] = [
  { label: "Dashboard", href: "/admin", icon: LayoutDashboard },
  { label: "Customers", href: "/admin/customers", icon: Building2 },
  { label: "Projects", href: "/admin/projects", icon: FolderKanban },
  { label: "Tasks", href: "/admin/tasks", icon: CheckSquare },
  { label: "Employees", href: "/admin/employees", icon: Users },
  { label: "Issues & Follow-ups", href: "/admin/issues", icon: AlertOctagon },
  { label: "IssueFlow", href: "#issueflow", icon: Globe, external: true },
  { label: "Reports", href: "/admin/reports", icon: BarChart3 },
  { label: "History", href: "/admin/history", icon: History },
  { label: "Notifications", href: "/admin/notifications", icon: Bell },
  { label: "Daily Follow-ups", href: "/admin/daily-followups", icon: ClipboardList },
  { label: "My To-Do", href: "/admin/todo", icon: ListTodo },
  { label: "Settings", href: "/admin/settings", icon: Settings },
];

interface AdminSidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  issueFlowUrl: string;
}

/**
 * Collapsible desktop sidebar and mobile slide-over navigation for all /admin routes.
 */
export function AdminSidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  issueFlowUrl,
}: AdminSidebarProps) {
  const pathname = usePathname();

  const isRouteActive = (href: string) =>
    href === "/admin" ? pathname === "/admin" : pathname.startsWith(href);

  const renderNavContent = (isMobile: boolean) => {
    const isCompact = !isMobile && collapsed;

    return (
      <div className="flex h-full flex-col bg-white">
        {/* Brand header */}
        <div
          className={`flex h-16 items-center border-b border-border px-4 ${
            isCompact ? "justify-center" : "justify-between"
          }`}
        >
          {isCompact ? (
            <Link
              href="/admin"
              aria-label="ProjectFlow Admin Dashboard"
              className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-xs font-bold text-white shadow-sm"
            >
              PF
            </Link>
          ) : (
            <BrandLogo href="/admin" size="sm" />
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

        {/* Navigation links */}
        <nav aria-label="Admin Navigation" className="flex-1 overflow-y-auto p-3">
          <ul className="space-y-1">
            {ADMIN_NAV_ITEMS.map((item) => {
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
                    className={`group flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                      active
                        ? "border border-accent/45 bg-accent/15 font-semibold text-foreground shadow-2xs"
                        : "border border-transparent text-muted-foreground hover:bg-secondary hover:text-foreground"
                    } ${isCompact ? "justify-center px-2" : ""}`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`h-4.5 w-4.5 shrink-0 ${
                          active
                            ? "text-accent"
                            : "text-muted-foreground/80 group-hover:text-foreground"
                        }`}
                        aria-hidden="true"
                      />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </span>
                    {!isCompact && item.badge && !active && (
                      <span className="rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-muted-foreground group-hover:bg-accent/20 group-hover:text-foreground">
                        {item.badge}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Logout action pinned at bottom */}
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
      {/* Desktop persistent collapsible sidebar */}
      <aside
        className={`hidden lg:flex lg:shrink-0 lg:flex-col border-r border-border bg-white transition-all duration-200 ${
          collapsed ? "lg:w-20" : "lg:w-64"
        }`}
      >
        {renderNavContent(false)}
      </aside>

      {/* Mobile slide-over drawer */}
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
