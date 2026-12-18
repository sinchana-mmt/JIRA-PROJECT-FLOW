import Link from "next/link";
import {
  UserPlus,
  FolderPlus,
  BarChart3,
  ArrowRight,
  type LucideIcon,
} from "lucide-react";

interface QuickActionItem {
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  primary?: boolean;
}

const ACTIONS: readonly QuickActionItem[] = [
  {
    label: "Add Employee",
    description: "Invite or create team account",
    href: "/admin/employees/new",
    icon: UserPlus,
  },
  {
    label: "Create Project",
    description: "Launch a new project workspace",
    href: "/admin/projects/new",
    icon: FolderPlus,
    primary: true,
  },
  {
    label: "View Reports",
    description: "Workload & PDF/CSV exports",
    href: "/admin/reports",
    icon: BarChart3,
  },
];

/**
 * Quick-action navigation links for core admin workflows.
 * Task creation lives inside Projects and Task Management.
 */
export function QuickActions() {
  return (
    <section
      aria-label="Quick Actions"
      className="rounded-2xl border border-border bg-white p-5 shadow-xs"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-bold text-foreground">Quick Actions</h2>
          <p className="text-xs text-muted-foreground">
            Shortcuts to manage employees, launch projects, and view analytics exports
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.label}
              href={action.href}
              className={`group flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-all duration-150 ${
                action.primary
                  ? "border-primary bg-primary text-white shadow-sm shadow-primary/10 hover:opacity-95"
                  : "border-border bg-background text-foreground hover:border-accent/60 hover:bg-secondary hover:text-foreground"
              }`}
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                    action.primary
                      ? "bg-white/15 text-white"
                      : "bg-white text-accent shadow-2xs"
                  }`}
                >
                  <Icon className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{action.label}</p>
                  <p
                    className={`truncate text-[11px] ${
                      action.primary ? "text-primary-foreground/80" : "text-muted-foreground"
                    }`}
                  >
                    {action.description}
                  </p>
                </div>
              </div>
              <ArrowRight
                className={`h-4 w-4 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 ${
                  action.primary ? "text-white" : "text-muted-foreground/80 group-hover:text-accent"
                }`}
                aria-hidden="true"
              />
            </Link>
          );
        })}
      </div>
    </section>
  );
}
