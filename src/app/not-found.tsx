import Link from "next/link";
import { ArrowLeft, Compass } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-secondary text-accent">
          <Compass className="h-6 w-6" aria-hidden="true" />
        </div>
        <p className="mt-4 text-xs font-bold uppercase tracking-wider text-accent">
          404 — Page Not Found
        </p>
        <h1 className="mt-1 text-xl font-bold text-foreground">
          We couldn&apos;t find that page
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          The project, task, or workspace link may have moved or is no longer available.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Return Home
          </Link>
        </div>
      </div>
    </div>
  );
}
