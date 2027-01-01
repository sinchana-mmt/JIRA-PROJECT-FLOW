import Link from "next/link";
import {
  Users,
  FolderKanban,
  ListChecks,
  CheckCircle2,
  Clock3,
  AlertTriangle,
  type LucideIcon,
} from "lucide-react";
import type { DashboardMetrics, UpcomingDeadlineItem } from "@/lib/admin-dashboard";
import { UpcomingDeadlinesStatTrigger } from "@/components/shared/UpcomingDeadlinesModal";

interface StatCardConfig {
  label: string;
  value: number;
  href: string;
  icon: LucideIcon;
  iconStyle: string;
}

interface DashboardStatsProps {
  metrics: DashboardMetrics;
  deadlines: UpcomingDeadlineItem[];
}

export function DashboardStats({ metrics, deadlines }: DashboardStatsProps) {
  const cards: StatCardConfig[] = [
    {
      label: "Employees",
      value: metrics.totalEmployees,
      href: "/admin/employees",
      icon: Users,
      iconStyle: "bg-secondary text-accent border-border",
    },
    {
      label: "Projects",
      value: metrics.totalProjects,
      href: "/admin/projects",
      icon: FolderKanban,
      iconStyle: "bg-secondary text-accent border-border",
    },
    {
      label: "Total Tasks",
      value: metrics.totalTasks,
      href: "/admin/tasks",
      icon: ListChecks,
      iconStyle: "bg-secondary text-accent border-border",
    },
    {
      label: "Completed",
      value: metrics.completedTasks,
      href: "/admin/tasks?status=DONE",
      icon: CheckCircle2,
      iconStyle: "bg-success/12 text-success border-success/35",
    },
    {
      label: "Pending",
      value: metrics.pendingTasks,
      href: "/admin/tasks?status=TODO",
      icon: Clock3,
      iconStyle: "bg-warning/15 text-warning border-warning/45",
    },
    {
      label: "Overdue",
      value: metrics.overdueTasks,
      href: "/admin/tasks?due=overdue",
      icon: AlertTriangle,
      iconStyle: "bg-destructive/12 text-destructive border-destructive/35",
    },
  ];

  return (
    <section aria-label="Dashboard Overview Metrics">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-7">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              href={card.href}
              className="group flex items-center justify-between gap-2 rounded-2xl border border-border bg-white p-3.5 shadow-xs transition-all duration-150 hover:-translate-y-0.5 hover:border-accent/70 hover:shadow-md hover:shadow-primary/10 focus:outline-none focus:ring-2 focus:ring-accent"
            >
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-muted-foreground group-hover:text-foreground">
                  {card.label}
                </p>
                <p className="mt-1 text-2xl font-extrabold tracking-tight text-foreground">
                  {card.value}
                </p>
              </div>
              <div
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${card.iconStyle}`}
              >
                <Icon className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
            </Link>
          );
        })}

        <UpcomingDeadlinesStatTrigger
          deadlines={deadlines}
          taskBasePath="/admin/tasks"
          showAssignee
        />
      </div>
    </section>
  );
}
