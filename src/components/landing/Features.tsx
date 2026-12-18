import {
  FolderKanban,
  CheckSquare,
  Columns3,
  Users,
  TrendingUp,
  BarChart3,
  Flag,
  CalendarClock,
  type LucideIcon,
} from "lucide-react";

interface FeatureItem {
  title: string;
  description: string;
  icon: LucideIcon;
  accent: string;
}

const FEATURES: readonly FeatureItem[] = [
  {
    title: "Project Management",
    description:
      "Create structured projects, define milestones, and organize teams with complete administrative oversight.",
    icon: FolderKanban,
    accent: "bg-secondary text-accent group-hover:bg-primary group-hover:text-white",
  },
  {
    title: "Task Management",
    description:
      "Break complex initiatives into clear, assignable tasks with detailed descriptions, status updates, and submissions.",
    icon: CheckSquare,
    accent: "bg-secondary text-accent group-hover:bg-primary group-hover:text-white",
  },
  {
    title: "Kanban Board",
    description:
      "Visualize every workflow stage from backlog to completion so bottlenecks are spotted and resolved early.",
    icon: Columns3,
    accent: "bg-secondary text-accent group-hover:bg-secondary group-hover:text-white",
  },
  {
    title: "Team Collaboration",
    description:
      "Keep administrators and employees aligned with task comments, feedback threads, and shared updates.",
    icon: Users,
    accent: "bg-secondary text-accent group-hover:bg-primary group-hover:text-white",
  },
  {
    title: "Progress Tracking",
    description:
      "Monitor real-time completion rates across employees, active sprints, and department-wide deliverables.",
    icon: TrendingUp,
    accent: "bg-success/12 text-success group-hover:bg-success group-hover:text-white",
  },
  {
    title: "Reports and Analytics",
    description:
      "Turn daily task updates into actionable metrics on workload balance, velocity, and delivery performance.",
    icon: BarChart3,
    accent: "bg-secondary text-accent group-hover:bg-primary group-hover:text-white",
  },
  {
    title: "Task Priorities",
    description:
      "Tag critical deliverables by urgency so team members always focus on the highest-impact work first.",
    icon: Flag,
    accent: "bg-warning/15 text-warning group-hover:bg-warning group-hover:text-white",
  },
  {
    title: "Deadline Management",
    description:
      "Set clear due dates, surface upcoming deliverables, and keep every project schedule on track.",
    icon: CalendarClock,
    accent: "bg-secondary text-foreground group-hover:bg-primary group-hover:text-white",
  },
];

/**
 * Eight-card feature grid detailing ProjectFlow's core capabilities.
 */
export function Features() {
  return (
    <section
      id="features"
      className="border-b border-border bg-background py-16 sm:py-20 lg:py-24 scroll-mt-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-accent/45 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wider text-accent">
            Platform Capabilities
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Everything You Need to Manage Your Projects
          </h2>
          <p className="mt-3 text-base text-muted-foreground sm:text-lg">
            Purpose-built tools for administrators planning work and employees
            delivering tasks every day.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:mt-14 lg:grid-cols-4 lg:gap-6">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article
                key={feature.title}
                className="group flex flex-col rounded-2xl border border-border bg-white p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-accent/60 hover:shadow-lg hover:shadow-primary/10"
              >
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-xl transition-colors duration-300 ${feature.accent}`}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>

                <h3 className="mt-5 text-lg font-bold text-foreground">
                  {feature.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {feature.description}
                </p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
