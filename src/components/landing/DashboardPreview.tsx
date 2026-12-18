import {
  FolderKanban,
  ListChecks,
  CheckCircle2,
  Clock3,
  Loader2,
  Activity,
} from "lucide-react";

interface MetricTile {
  label: string;
  value: string;
  sublabel: string;
  icon: typeof FolderKanban;
  accentClass: string;
}

const SUMMARY_METRICS: readonly MetricTile[] = [
  {
    label: "Total Projects",
    value: "12",
    sublabel: "4 active sprints",
    icon: FolderKanban,
    accentClass: "bg-secondary text-accent border-border",
  },
  {
    label: "Total Tasks",
    value: "148",
    sublabel: "Across all teams",
    icon: ListChecks,
    accentClass: "bg-secondary text-accent border-border",
  },
];

const STATUS_METRICS = [
  {
    label: "Completed",
    value: 96,
    color: "text-success bg-success/12 border-success/35/80",
    dot: "bg-success",
    icon: CheckCircle2,
  },
  {
    label: "In Progress",
    value: 31,
    color: "text-foreground bg-secondary border-border/80",
    dot: "bg-secondary0",
    icon: Loader2,
  },
  {
    label: "Pending",
    value: 21,
    color: "text-foreground bg-warning/15 border-warning/45",
    dot: "bg-warning",
    icon: Clock3,
  },
] as const;

const SAMPLE_ACTIVITIES = [
  {
    id: "PF-214",
    initials: "AR",
    avatarBg: "bg-primary",
    actor: "Ananya Rao",
    action: "completed",
    task: "API Auth Rate Limiter",
    time: "12m ago",
    status: "Done",
    statusStyle: "bg-success/12 text-success border-success/35",
  },
  {
    id: "PF-209",
    initials: "MK",
    avatarBg: "bg-primary",
    actor: "Marcus Kim",
    action: "moved to In Progress",
    task: "Q3 Analytics Export View",
    time: "38m ago",
    status: "In Progress",
    statusStyle: "bg-secondary text-foreground border-border",
  },
  {
    id: "PF-198",
    initials: "SP",
    avatarBg: "bg-primary",
    actor: "Sonia Patel",
    action: "submitted review for",
    task: "Mobile Onboarding Flow",
    time: "1h ago",
    status: "Pending",
    statusStyle: "bg-warning/15 text-foreground border-warning/45",
  },
] as const;

/**
 * Illustrative workspace snapshot displayed alongside the hero copy.
 * All figures and events represent sample data for demonstration only.
 */
export function DashboardPreview() {
  return (
    <div className="relative mx-auto w-full max-w-xl lg:max-w-none">
      {/* Subtle decorative glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 rounded-3xl bg-gradient-to-tr from-secondary via-accent/10 to-secondary/50 blur-2xl"
      />
      
      <div className="relative overflow-hidden rounded-2xl border border-border bg-white shadow-xl shadow-primary/10">
        {/* Window top bar */}
        {/* <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-primary px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-secondary" />
              <span className="h-2.5 w-2.5 rounded-full bg-secondary" />
              <span className="h-2.5 w-2.5 rounded-full bg-secondary" />
            </div>
            <span className="ml-2 font-mono text-xs font-medium text-muted-foreground/60">
              workspace / overview
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent bg-accent/20 px-2.5 py-0.5 text-[11px] font-medium text-accent">
            <span className="h-1.5 w-1.5 rounded-full bg-success/15" aria-hidden="true" />
            Sample Preview
          </span>
        </div>  */}
        <div className="space-y-4 p-4 sm:p-5">
          {/* Primary Totals */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {SUMMARY_METRICS.map((metric) => {
              const Icon = metric.icon;
              return (
                <div
                  key={metric.label}
                  className="flex items-center justify-between rounded-xl border border-border bg-background p-3.5"
                >
                  <div>
                    <p className="text-xs font-medium text-muted-foreground">{metric.label}</p>
                    <p className="mt-0.5 text-2xl font-bold tracking-tight text-foreground">
                      {metric.value}
                    </p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{metric.sublabel}</p>
                  </div>
                  <div
                    className={`flex h-10 w-10 items-center justify-center rounded-xl border ${metric.accentClass}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                </div>
              );
            })}
          </div> 

          {/* Task Status Breakdown */}
          <div className="grid grid-cols-3 gap-2.5">
            {STATUS_METRICS.map((status) => {
              const Icon = status.icon;
              return (
                <div
                  key={status.label}
                  className={`rounded-xl border px-3 py-2.5 ${status.color}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[11px] font-semibold uppercase tracking-wide">
                      {status.label}
                    </span>
                    <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
                  </div>
                  <p className="mt-1 text-lg font-bold sm:text-xl">{status.value}</p>
                </div>
              );
            })}
          </div>

          {/* Project Progress Percentage */}
          <div className="rounded-xl border border-border bg-white p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-foreground">
                  Overall Project Progress
                </p>
                <p className="text-[11px] text-muted-foreground">
                  96 of 148 tasks completed across active milestones
                </p>
              </div>
              <span className="font-mono text-base font-bold text-accent">
                65%
              </span>
            </div>
            <div
              className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-secondary"
              role="progressbar"
              aria-valuenow={65}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Sample project progress 65 percent"
            >
              <div className="flex h-full w-full">
                <div className="h-full w-[65%] rounded-l-full bg-accent" />
                <div className="h-full w-[21%] bg-secondary" />
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-accent" />
                Completed (65%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-secondary" />
                In Progress (21%)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-secondary" />
                Pending (14%)
              </span>
            </div>
          </div>

          {/* Recent Activities */}
          <div className="rounded-xl border border-border bg-background p-3.5">
            <div className="mb-2.5 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Activity className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                Recent Activities
              </div>
              <span className="text-[11px] text-muted-foreground/80">Illustrative feed</span>
            </div>

            <ul className="space-y-2.5">
              {SAMPLE_ACTIVITIES.map((activity) => (
                <li
                  key={activity.id}
                  className="flex items-start justify-between gap-2 rounded-lg border border-border bg-white px-3 py-2 text-xs"
                >
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white ${activity.avatarBg}`}
                    >
                      {activity.initials}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-foreground/85">
                        <span className="font-semibold text-foreground">
                          {activity.actor}
                        </span>{" "}
                        {activity.action}{" "}
                        <span className="font-medium text-foreground">
                          {activity.task}
                        </span>
                      </p>
                      <div className="mt-0.5 flex items-center gap-2 text-[11px] text-muted-foreground/80">
                        <span className="font-mono text-accent">{activity.id}</span>
                        <span aria-hidden="true">•</span>
                        <span>{activity.time}</span>
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${activity.statusStyle}`}
                  >
                    {activity.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}
