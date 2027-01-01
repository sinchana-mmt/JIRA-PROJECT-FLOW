"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

const emptySubscribe = () => () => {};

export function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

interface ChartCardProps {
  title: string;
  subtitle?: string;
  isEmpty: boolean;
  emptyIcon: LucideIcon;
  emptyTitle: string;
  emptyDescription?: string;
  compact?: boolean;
  children: ReactNode;
}

export function ChartCard({
  title,
  subtitle,
  isEmpty,
  emptyIcon: EmptyIcon,
  emptyTitle,
  emptyDescription,
  compact = false,
  children,
}: ChartCardProps) {
  const isClient = useIsClient();

  return (
    <section
      className={`flex min-h-0 flex-1 flex-col rounded-2xl border border-border bg-white shadow-xs ${
        compact ? "p-4" : "p-5"
      }`}
    >
      <div className={compact ? "mb-2" : "mb-4"}>
        <h2 className="text-sm font-bold text-foreground">{title}</h2>
        {subtitle && (
          <p className="mt-0.5 text-[11px] text-muted-foreground">{subtitle}</p>
        )}
      </div>

      {isEmpty ? (
        <div
          className={`flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background px-4 text-center ${
            compact ? "py-5" : "py-10"
          }`}
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white text-accent shadow-xs">
            <EmptyIcon className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          <p className="mt-2 text-xs font-semibold text-foreground">{emptyTitle}</p>
          {emptyDescription && (
            <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-muted-foreground">
              {emptyDescription}
            </p>
          )}
        </div>
      ) : (
        <div
          className={`w-full min-w-0 flex-1 ${
            compact ? "min-h-[168px]" : "h-64"
          }`}
        >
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
