import {
  Layers,
  Users2,
  ClipboardCheck,
  Zap,
  CalendarCheck2,
  Eye,
  Shield,
  UserCheck,
} from "lucide-react";

const BENEFITS = [
  {
    title: "Centralized project management",
    description:
      "Replace scattered spreadsheets and disconnected chats with one structured source of truth for every project.",
    icon: Layers,
  },
  {
    title: "Better employee coordination",
    description:
      "Align administrators and team members around shared priorities, comment threads, and timely handoffs.",
    icon: Users2,
  },
  {
    title: "Clear task assignments",
    description:
      "Every task has a dedicated owner, priority tag, and clear acceptance criteria so nothing falls through the cracks.",
    icon: ClipboardCheck,
  },
  {
    title: "Improved productivity",
    description:
      "Eliminate status meetings with instant visibility into active work, blockers, and completed deliverables.",
    icon: Zap,
  },
  {
    title: "Deadline visibility",
    description:
      "Track upcoming due dates across sprints and projects so teams deliver reliably ahead of schedule.",
    icon: CalendarCheck2,
  },
  {
    title: "Transparent progress tracking",
    description:
      "See real-time completion percentages and team workload distribution at a glance.",
    icon: Eye,
  },
] as const;

/**
 * Benefits and team alignment section highlighting why organizations choose ProjectFlow.
 */
export function Benefits() {
  return (
    <section
      id="about"
      className="border-b border-border bg-secondary/50 py-16 sm:py-20 lg:py-24 scroll-mt-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
          {/* Left column: Heading + role summary */}
          <div className="lg:col-span-5">
            <span className="inline-flex items-center rounded-full border border-accent/45 bg-secondary px-3 py-1 text-xs font-semibold uppercase tracking-wider text-accent">
              About ProjectFlow
            </span>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
              Why Choose ProjectFlow?
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              ProjectFlow bridges the gap between high-level leadership planning
              and day-to-day execution. Administrators gain total project
              oversight while employees get a focused space to deliver their
              best work.
            </p>

            {/* Role cards */}
            <div className="mt-8 space-y-4">
              <div className="rounded-2xl border border-border bg-background p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white">
                    <Shield className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-foreground">
                    For Administrators
                  </h3>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                  Manage employees, create projects, assign tasks with clear
                  deadlines, monitor team progress, and communicate directly on
                  deliverables.
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-background p-5">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-white">
                    <UserCheck className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-bold text-foreground">
                    For Employees
                  </h3>
                </div>
                <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                  View assigned tasks, update work status in real time, add
                  progress comments, and submit completed work with confidence.
                </p>
              </div>
            </div>
          </div>

          {/* Right column: Six benefit cards */}
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:col-span-7">
            {BENEFITS.map((benefit) => {
              const Icon = benefit.icon;
              return (
                <article
                  key={benefit.title}
                  className="group rounded-2xl border border-border bg-white p-6 shadow-xs transition-all duration-300 hover:-translate-y-1 hover:border-accent/60 hover:shadow-md hover:shadow-primary/10"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-secondary text-accent transition-colors duration-300 group-hover:bg-primary group-hover:text-white">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-base font-bold capitalize text-foreground">
                    {benefit.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {benefit.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
