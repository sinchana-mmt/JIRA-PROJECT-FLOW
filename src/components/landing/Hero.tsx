import Link from "next/link";
import { ArrowRight, Sparkles, ShieldCheck, Users, CheckCircle2 } from "lucide-react";
import { DashboardPreview } from "@/components/landing/DashboardPreview";

const HERO_HIGHLIGHTS = [
  { icon: ShieldCheck, label: "Role-based team workspaces" },
  { icon: Users, label: "Admin & employee alignment" },
  { icon: CheckCircle2, label: "Clear milestone tracking" },
] as const;

/**
 * Hero section introducing ProjectFlow alongside an illustrative workspace preview.
 */
export function Hero() {
  return (
    <section
      id="home"
      className="relative overflow-hidden border-b border-border bg-background bg-grid-slate scroll-mt-16"
    >
      {/* Subtle indigo/blue top-right gradient wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-96 bg-gradient-to-b from-secondary/75 via-background to-transparent"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          {/* Left column: Headline, value prop, CTAs */}
          <div className="lg:col-span-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-accent/45 bg-secondary px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-xs">
              <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
              Centralized Project &amp; Task Management
            </div>

            <h1 className="mt-6 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl lg:text-[3.25rem] lg:leading-[1.12]">
              Plan Better.{" "}
              <span className="text-foreground underline decoration-accent decoration-2 underline-offset-8">
                Work Smarter.
              </span>{" "}
              Deliver Faster.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              Bring your projects, tasks, and team together with ProjectFlow.
              Organize work, assign responsibilities, track progress, and
              deliver projects efficiently from one centralized workspace.
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="mt-8 flex flex-col gap-3.5 sm:flex-row sm:items-center">
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-6 py-3.5 text-sm font-semibold text-white shadow-md shadow-primary/10 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 sm:text-base"
              >
                Get Started Free
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>

              <a
                href="#features"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-white px-6 py-3.5 text-sm font-semibold text-foreground/85 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-accent/60 hover:bg-secondary hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:text-base"
              >
                Explore Features
              </a>
            </div>

            {/* Key capability chips */}
            <ul className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border pt-6">
              {HERO_HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <li
                    key={item.label}
                    className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground sm:text-sm"
                  >
                    <Icon className="h-4 w-4 text-accent" aria-hidden="true" />
                    <span>{item.label}</span>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Right column: Illustrative Dashboard Preview */}
          <div className="lg:col-span-6">
            <DashboardPreview />
          </div>
        </div>
      </div>
    </section>
  );
}
