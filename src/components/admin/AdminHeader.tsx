"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  ChevronDown,
  LogOut,
  Settings,
  ShieldCheck,
  ChevronRight,
  UserPlus,
  FolderPlus,
  PlusSquare,
  BarChart3,
} from "lucide-react";
import { Role } from "@prisma/client";
import { logoutAction } from "@/app/actions/auth";
import { UserAvatar } from "@/components/UserAvatar";
import { GlobalSearch } from "@/components/search/GlobalSearch";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import type { HeaderNotificationsData } from "@/lib/notifications-types";

export interface AdminUserSummary {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  role: string;
}

interface AdminHeaderProps {
  user: AdminUserSummary;
  notifications: HeaderNotificationsData;
  onOpenMobileMenu: () => void;
}

const ROUTE_TITLES: Record<string, string> = {
  "/admin": "Dashboard",
  "/admin/employees": "Employees",
  "/admin/customers": "Customers",
  "/admin/projects": "Projects",
  "/admin/tasks": "Tasks",
  "/admin/issues": "Issues & Follow-ups",
  "/admin/issueflow": "IssueFlow",
  "/admin/history": "History",
  "/admin/daily-followups": "Daily Follow-ups",
  "/admin/todo": "My To-Do",
  "/admin/notifications": "Notifications",
  "/admin/reports": "Reports",
  "/admin/settings": "Settings",
};

function resolvePageTitle(pathname: string): string {
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];
  if (pathname === "/admin/employees/new") return "Add Employee";
  if (pathname.startsWith("/admin/employees/") && pathname.endsWith("/edit")) {
    return "Edit Employee";
  }
  if (pathname.startsWith("/admin/employees/")) return "Employee Details";
  if (pathname === "/admin/customers/new") return "Add Customer";
  if (pathname.startsWith("/admin/customers/") && pathname.endsWith("/edit")) {
    return "Edit Customer";
  }
  if (pathname.startsWith("/admin/customers/") && pathname.includes("/branches/")) {
    return "Branch Details";
  }
  if (pathname.startsWith("/admin/customers/")) return "Customer Dashboard";
  if (pathname === "/admin/projects/new") return "Create Project";
  if (pathname.startsWith("/admin/projects/") && pathname.endsWith("/edit")) {
    return "Edit Project";
  }
  if (pathname.startsWith("/admin/projects/")) return "Project Details";
  if (pathname === "/admin/tasks/new") return "Create Task";
  if (pathname.startsWith("/admin/tasks/") && pathname.endsWith("/edit")) {
    return "Edit Task";
  }
  if (pathname === "/admin/issues/new") return "Report Issue";
  if (pathname.startsWith("/admin/issues/")) return "Issue Details";
  if (pathname.startsWith("/admin/issueflow/")) return "IssueFlow Issue";
  if (pathname.startsWith("/admin/daily-followups/")) return "Follow-up Details";
  if (pathname.startsWith("/admin/tasks/")) return "Task Details";
  return "Dashboard";
}

export function AdminHeader({
  user,
  notifications,
  onOpenMobileMenu,
}: AdminHeaderProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const pageTitle = resolvePageTitle(pathname);
  const displayName = user.name?.trim() || "Administrator";

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-white/95 backdrop-blur-md">
      <div className="flex h-16 items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex lg:hidden items-center justify-center rounded-xl border border-border bg-white p-2 text-muted-foreground transition-colors hover:bg-background hover:text-accent"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="min-w-0">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1 text-xs font-medium text-muted-foreground"
            >
              <Link href="/admin" className="hover:text-accent">
                Admin
              </Link>
              <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate text-foreground/85">{pageTitle}</span>
            </nav>
            <h1 className="truncate text-lg font-bold tracking-tight text-foreground sm:text-xl">
              {pageTitle}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <div className="hidden xl:flex items-center gap-1.5 rounded-xl border border-border bg-background/80 p-1">
            <Link
              href="/admin/employees/new"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-foreground/85 transition-colors hover:bg-white hover:text-foreground"
            >
              <UserPlus className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Add Employee
            </Link>
            <Link
              href="/admin/projects/new"
              className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1.5 text-xs font-semibold text-white shadow-2xs transition-opacity hover:opacity-95"
            >
              <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
              New Project
            </Link>
            <Link
              href="/admin/tasks/new"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-foreground/85 transition-colors hover:bg-white hover:text-foreground"
            >
              <PlusSquare className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              New Task
            </Link>
            <Link
              href="/admin/reports"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-foreground/85 transition-colors hover:bg-white hover:text-foreground"
            >
              <BarChart3 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Reports
            </Link>
          </div>

          <GlobalSearch role={Role.ADMIN} />
          <NotificationBell role={Role.ADMIN} initialData={notifications} />

          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2 rounded-xl border border-border bg-white py-1.5 pr-2.5 pl-1.5 text-left transition-colors hover:border-accent/60 hover:bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <UserAvatar
                name={user.name}
                email={user.email}
                image={user.image}
                size="sm"
              />

              <div className="hidden sm:block max-w-[130px]">
                <p className="truncate text-xs font-semibold text-foreground">
                  {displayName}
                </p>
                <p className="truncate text-[10px] font-medium text-accent">
                  Administrator
                </p>
              </div>
              <ChevronDown
                className="h-4 w-4 text-muted-foreground/80"
                aria-hidden="true"
              />
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-border bg-white py-1.5 shadow-xl shadow-primary/10"
              >
                <div className="border-b border-border px-4 py-3">
                  <p className="truncate text-sm font-bold text-foreground">
                    {displayName}
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                  <span className="mt-2 inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-[10px] font-semibold text-foreground">
                    <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                    {user.role}
                  </span>
                </div>

                <div className="xl:hidden border-b border-border py-1">
                  <Link
                    href="/admin/employees/new"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-foreground/85 hover:bg-background"
                  >
                    <UserPlus className="h-4 w-4 text-accent" aria-hidden="true" />
                    Add Employee
                  </Link>
                  <Link
                    href="/admin/projects/new"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-foreground/85 hover:bg-background"
                  >
                    <FolderPlus className="h-4 w-4 text-accent" aria-hidden="true" />
                    New Project
                  </Link>
                  <Link
                    href="/admin/tasks/new"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-foreground/85 hover:bg-background"
                  >
                    <PlusSquare className="h-4 w-4 text-accent" aria-hidden="true" />
                    New Task
                  </Link>
                  <Link
                    href="/admin/reports"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-foreground/85 hover:bg-background"
                  >
                    <BarChart3 className="h-4 w-4 text-accent" aria-hidden="true" />
                    Reports
                  </Link>
                </div>

                <div className="py-1">
                  <Link
                    href="/admin/settings"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-foreground/85 hover:bg-background hover:text-foreground"
                  >
                    <Settings className="h-4 w-4 text-muted-foreground/80" aria-hidden="true" />
                    Workspace Settings
                  </Link>
                </div>

                <div className="border-t border-border pt-1">
                  <form action={logoutAction}>
                    <button
                      type="submit"
                      role="menuitem"
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-xs font-semibold text-destructive hover:bg-destructive/12"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Logout
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
