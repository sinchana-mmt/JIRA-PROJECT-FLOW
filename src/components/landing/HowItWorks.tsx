import { Building2, FolderPlus, Rocket, ArrowRight } from "lucide-react";

const STEPS = [
  {
    number: "01",
    title: "Create Your Workspace",
    description: "Create an account and set up your workspace.",
    detail:
      "Configure your organization structure, invite administrators and employees, and establish clear team roles in minutes.",
    icon: Building2,
  },
  {
    number: "02",
    title: "Organize Your Projects",
    description:
      "Create projects, assign employees, add tasks, and set deadlines.",
    detail:
      "Break objectives into actionable tasks, set priority levels, and assign responsibilities with transparent due dates.",
    icon: FolderPlus,
  },
  {
    number: "03",
    title: "Track and Deliver",
    description:
      "Monitor progress, communicate with your team, and complete projects.",
    detail:
      "Review real-time task updates, collaborate through comments, and approve completed work from one unified dashboard.",
    icon: Rocket,
  },
] as const;

/**
 * Three-step onboarding and execution workflow section.
 */
export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="border-b border-border bg-secondary/50 py-16 sm:py-20 lg:py-24 scroll-mt-16"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full border border-border bg-secondary px-3 py-1 text-xs font-semibold uppercase tracking-wider text-foreground">
            How It Works
          </span>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            Manage Your Work in Three Simple Steps
          </h2>
          <p className="mt-3 text-base text-muted-foreground sm:text-lg">
            Move from initial workspace setup to predictable, on-time project
            delivery without unnecessary complexity.
          </p>
        </div>

        <div className="relative mt-12 lg:mt-16">
          {/* Desktop connector line */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-14 right-[16%] left-[16%] hidden h-0.5 bg-border lg:block"
          />

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3 lg:gap-8">
            {STEPS.map((step, index) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.number}
                  className="relative flex flex-col rounded-2xl border border-border bg-background p-6 transition-all duration-300 hover:-translate-y-1 hover:border-accent/60 hover:bg-white hover:shadow-lg hover:shadow-primary/10 sm:p-8"
                >
                  <div className="flex items-center justify-between">
                    <div className="relative z-10 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-white shadow-sm shadow-primary/10">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </div>
                    <span className="font-mono text-2xl font-bold tracking-tight text-accent/25">
                      {step.number}
                    </span>
                  </div>

                  <div className="mt-6">
                    <p className="font-mono text-xs font-semibold uppercase tracking-wider text-accent">
                      Step {index + 1}
                    </p>
                    <h3 className="mt-1.5 text-xl font-bold text-foreground">
                      {step.title}
                    </h3>
                    <p className="mt-2.5 text-sm font-medium text-foreground">
                      {step.description}
                    </p>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {step.detail}
                    </p>
                  </div>

                  {index < STEPS.length - 1 && (
                    <div
                      aria-hidden="true"
                      className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-accent md:hidden"
                    >
                      <span>Next step</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
