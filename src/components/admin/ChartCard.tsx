"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

const emptySubscribe = () => () => {};

/**
 * Hydration-safe client detector so Recharts ResponsiveContainer mounts only in the browser.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

interface ChartCardProps {
  title: string;
  subtitle: string;
  isEmpty: boolean;
  emptyIcon: LucideIcon;
  emptyTitle: string;
  emptyDescription: string;
  children: ReactNode;
}

/**
 * Shared card layout for Recharts analytics panels with consistent empty states.
 */
export function ChartCard({
  title,
  subtitle,
  isEmpty,
  emptyIcon: EmptyIcon,
  emptyTitle,
  emptyDescription,
  children,
}: ChartCardProps) {
  const isClient = useIsClient();

  return (
    <section className="flex flex-col rounded-2xl border border-border bg-white p-5 shadow-xs">
      <div className="mb-4">
        <h2 className="text-base font-bold text-foreground">{title}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>
      </div>

      {isEmpty ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background px-4 py-10 text-center">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-accent shadow-xs">
            <EmptyIcon className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm font-semibold text-foreground">{emptyTitle}</p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-muted-foreground">
            {emptyDescription}
          </p>
        </div>
      ) : (
        <div className="h-64 w-full min-w-0">
          {isClient ? (
            children
          ) : (
            <div className="flex h-full items-center justify-center text-xs text-muted-foreground/80">
              Loading chart...
            </div>
          )}
        </div>
      )}
    </section>
  );
}
