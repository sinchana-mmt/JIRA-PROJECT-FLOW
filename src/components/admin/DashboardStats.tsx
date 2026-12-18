import {
  Users,
  FolderKanban,
  ListChecks,
  CheckCircle2,
  Clock3,
  AlertTriangle,
  type LucideIcon,
} from "lucide-react";
import type { DashboardMetrics } from "@/lib/admin-dashboard";

interface StatCardConfig {
  label: string;
  value: number;
  caption: string;
  icon: LucideIcon;
  iconStyle: string;
  badgeStyle: string;
  badgeText: string;
}

interface DashboardStatsProps {
  metrics: DashboardMetrics;
}

/**
 * Six-card KPI summary row backed by live PostgreSQL counts and honest zero states
 * for models scheduled for upcoming parts.
 */
export function DashboardStats({ metrics }: DashboardStatsProps) {
  const cards: StatCardConfig[] = [
    {
      label: "Total Employees",
      value: metrics.totalEmployees,
      caption: `${metrics.activeEmployees} active employee ${
        metrics.activeEmployees === 1 ? "account" : "accounts"
      }`,
      icon: Users,
      iconStyle: "bg-secondary text-accent border-border",
      badgeStyle: "bg-success/12 text-success border-success/35/80",
      badgeText: "Live DB",
    },
    {
      label: "Total Projects",
      value: metrics.totalProjects,
      caption: metrics.hasProjectModel
        ? "Projects across workspace"
        : "Awaiting Project model (Part 4)",
      icon: FolderKanban,
      iconStyle: "bg-secondary text-accent border-border",
      badgeStyle: "bg-secondary text-muted-foreground border-border",
      badgeText: metrics.hasProjectModel ? "Live DB" : "Pending Schema",
    },
    {
      label: "Total Tasks",
      value: metrics.totalTasks,
      caption: metrics.hasTaskModel
        ? "Assigned & backlog tasks"
        : "Awaiting Task model (Part 4)",
      icon: ListChecks,
      iconStyle: "bg-secondary text-accent border-border",
      badgeStyle: "bg-secondary text-muted-foreground border-border",
      badgeText: metrics.hasTaskModel ? "Live DB" : "Pending Schema",
    },
    {
      label: "Completed Tasks",
      value: metrics.completedTasks,
      caption: metrics.hasTaskModel
        ? "Tasks marked as Done"
        : "No task records yet",
      icon: CheckCircle2,
      iconStyle: "bg-success/12 text-success border-success/35",
      badgeStyle: "bg-secondary text-muted-foreground border-border",
      badgeText: metrics.hasTaskModel ? "Live DB" : "Empty",
    },
    {
      label: "Pending Tasks",
      value: metrics.pendingTasks,
      caption: metrics.hasTaskModel
        ? "To Do, In Progress & In Review"
        : "No task records yet",
      icon: Clock3,
      iconStyle: "bg-warning/15 text-warning border-warning/45",
      badgeStyle: "bg-secondary text-muted-foreground border-border",
      badgeText: metrics.hasTaskModel ? "Live DB" : "Empty",
    },
    {
      label: "Overdue Tasks",
      value: metrics.overdueTasks,
      caption: metrics.hasTaskModel
        ? "Past due date and open"
        : "No overdue records",
      icon: AlertTriangle,
      iconStyle: "bg-destructive/12 text-destructive border-destructive/35",
      badgeStyle: "bg-secondary text-muted-foreground border-border",
      badgeText: metrics.hasTaskModel ? "Live DB" : "Empty",
    },
  ];

  return (
    <section aria-label="Dashboard Overview Metrics">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <article
              key={card.label}
              className="rounded-2xl border border-border bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/60 hover:shadow-md hover:shadow-primary/10"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    {card.label}
                  </p>
                  <p className="mt-2 text-3xl font-extrabold tracking-tight text-foreground">
                    {card.value}
                  </p>
                </div>
                <div
                  className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${card.iconStyle}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
                <p className="truncate text-xs text-muted-foreground">{card.caption}</p>
                <span
                  className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${card.badgeStyle}`}
                >
                  {card.badgeText}
                </span>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
