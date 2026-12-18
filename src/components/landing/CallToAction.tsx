import Link from "next/link";
import { ArrowRight } from "lucide-react";

/**
 * High-contrast call-to-action banner encouraging workspace registration.
 */
export function CallToAction() {
  return (
    <section className="bg-background py-16 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-14 text-center shadow-xl shadow-primary/10 sm:px-12 sm:py-16 lg:py-20">
          {/* Subtle grid & glow accents */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-grid-slate opacity-20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-64 w-96 -translate-x-1/2 rounded-full bg-accent/25 blur-3xl"
          />

          <div className="relative mx-auto max-w-2xl">
            <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Ready to Take Control of Your Projects?
            </h2>
            <p className="mt-4 text-base leading-relaxed text-primary-foreground/80 sm:text-lg">
              Bring your team together, organize your work, and deliver better
              results with ProjectFlow.
            </p>

            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-7 py-3.5 text-sm font-bold text-foreground shadow-lg transition-all duration-200 hover:-translate-y-0.5 hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-primary sm:text-base"
              >
                Get Started Today
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center rounded-xl border border-accent bg-white/5 px-6 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white sm:text-base"
              >
                Sign In to Workspace
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
