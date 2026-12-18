"use client";

import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";

interface ErrorFallbackCardProps {
  title?: string;
  description?: string;
  homeHref?: string;
  homeLabel?: string;
  onRetry?: () => void;
}

export function ErrorFallbackCard({
  title = "Something went wrong",
  description = "We encountered an unexpected issue while loading this view. Please try again, or contact your workspace administrator if the problem persists.",
  homeHref = "/",
  homeLabel = "Back to Home",
  onRetry,
}: ErrorFallbackCardProps) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-border bg-white p-6 text-center shadow-sm sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/12 text-destructive">
          <AlertTriangle className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-lg font-bold text-foreground">{title}</h2>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          {description}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Try Again
            </button>
          )}
          <Link
            href={homeHref}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            {homeLabel}
          </Link>
        </div>
      </div>
    </div>
  );
}
