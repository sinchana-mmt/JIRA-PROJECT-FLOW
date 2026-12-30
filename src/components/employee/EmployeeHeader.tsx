"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Menu,
  ChevronDown,
  LogOut,
  User,
  ChevronRight,
  UserCheck,
} from "lucide-react";
import { Role } from "@prisma/client";
import { logoutAction } from "@/app/actions/auth";
import { UserAvatar } from "@/components/UserAvatar";
import { GlobalSearch } from "@/components/search/GlobalSearch";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import type { HeaderNotificationsData } from "@/lib/notifications-types";

export interface EmployeeUserSummary {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  role: string;
}

interface EmployeeHeaderProps {
  user: EmployeeUserSummary;
  notifications: HeaderNotificationsData;
  onOpenMobileMenu: () => void;
}

const ROUTE_TITLES: Record<string, string> = {
  "/employee": "Dashboard",
  "/employee/customers": "Customers",
  "/employee/projects": "My Projects",
  "/employee/tasks": "My Tasks",
  "/employee/issues": "Issues & Follow-ups",
  "/employee/issueflow": "IssueFlow",
  "/employee/history": "My History",
  "/employee/todo": "My To-Do",
  "/employee/daily-followup": "Daily Follow-up / Work Documentation",
  "/employee/reports": "My Workload",
  "/employee/notifications": "Notifications",
  "/employee/profile": "Profile",
};

function resolvePageTitle(pathname: string): string {
  if (ROUTE_TITLES[pathname]) return ROUTE_TITLES[pathname];
  if (
    pathname.startsWith("/employee/customers/") &&
    pathname.includes("/branches/")
  ) {
    return "Branch Details";
  }
  if (pathname.startsWith("/employee/customers/")) return "Customer Overview";
  if (pathname === "/employee/issues/new") return "Report Issue";
  if (pathname.startsWith("/employee/issues/")) return "Issue Details";
  if (pathname.startsWith("/employee/issueflow/")) return "IssueFlow Issue";
  if (pathname.startsWith("/employee/projects/")) return "Project Details";
  if (pathname.startsWith("/employee/tasks/")) return "Task Details";
  return "Dashboard";
}

/**
 * Sticky top header for the Employee Workspace portal.
 */
export function EmployeeHeader({
  user,
  notifications,
  onOpenMobileMenu,
}: EmployeeHeaderProps) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const pageTitle = resolvePageTitle(pathname);
  const displayName = user.name?.trim() || "Team Member";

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
      <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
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
              <Link href="/employee" className="hover:text-accent">
                Employee
              </Link>
              <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate text-foreground/85">{pageTitle}</span>
            </nav>
            <h1 className="truncate text-lg font-bold tracking-tight text-foreground sm:text-xl">
              {pageTitle}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2.5 sm:gap-3">
          <GlobalSearch role={Role.EMPLOYEE} />
          <NotificationBell role={Role.EMPLOYEE} initialData={notifications} />

          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-expanded={menuOpen}
              aria-haspopup="menu"
              className="flex items-center gap-2.5 rounded-xl border border-border bg-white py-1.5 pr-2.5 pl-1.5 text-left transition-colors hover:border-accent/60 hover:bg-background"
            >
              <UserAvatar
                name={user.name}
                email={user.email}
                image={user.image}
                size="sm"
              />
              <div className="hidden sm:block max-w-[140px]">
                <p className="truncate text-xs font-semibold text-foreground">
                  {displayName}
                </p>
                <p className="truncate text-[10px] font-medium text-accent">
                  Employee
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
                    <UserCheck className="h-3 w-3" aria-hidden="true" />
                    {user.role}
                  </span>
                </div>

                <div className="py-1">
                  <Link
                    href="/employee/profile"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-foreground/85 hover:bg-background hover:text-foreground"
                  >
                    <User className="h-4 w-4 text-muted-foreground/80" aria-hidden="true" />
                    My Profile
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
