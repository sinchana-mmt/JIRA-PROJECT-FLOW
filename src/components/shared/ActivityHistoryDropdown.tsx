"use client";

import { useState } from "react";
import { ArrowRight, ChevronDown, ChevronUp, History, Lock } from "lucide-react";

export interface ActivityHistoryEntry {
  id: string;
  category: string;
  action: string;
  actorName: string;
  oldValue?: string | null;
  newValue?: string | null;
  description?: string | null;
  createdAt: Date | string;
}

interface ActivityHistoryDropdownProps {
  entries: ActivityHistoryEntry[];
  emptyMessage?: string;
}

function formatDateTime(value: Date | string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value));
}

/**
 * Expandable, read-only & immutable chronological Activity & History dropdown
 * used inside Story and Bug details pages.
 */
export function ActivityHistoryDropdown({
  entries,
  emptyMessage = "No activity recorded yet.",
}: ActivityHistoryDropdownProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <section className="overflow-hidden rounded-2xl border border-border bg-white shadow-xs">
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between gap-3 px-6 py-4 text-left transition-colors hover:bg-background"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-secondary text-accent">
            <History className="h-4 w-4" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold tracking-wider uppercase text-foreground">
                ACTIVITY &amp; HISTORY
              </h3>
              <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-foreground/85">
                {entries.length}
              </span>
            </div>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Read-only immutable chronological audit trail
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground/85">
          {expanded ? (
            <>
              Hide
              <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          ) : (
            <>
              Expand
              <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            </>
          )}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-border bg-background/50 px-6 py-5">
          {entries.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-white px-4 py-6 text-center text-xs text-muted-foreground">
              {emptyMessage}
            </p>
          ) : (
            <ol className="relative space-y-4 border-l-2 border-border pl-5">
              {entries.map((entry) => (
                <li key={entry.id} className="relative">
                  <span
                    className="absolute -left-[25px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-accent"
                    aria-hidden="true"
                  />
                  <div className="rounded-xl border border-border bg-white p-3.5 text-xs shadow-2xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="rounded-md bg-secondary px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-foreground">
                          {entry.category}
                        </span>
                        <span className="font-semibold text-foreground">
                          {entry.actorName}
                        </span>
                        <span className="text-foreground/85">{entry.action}</span>
                      </div>
                      <time className="text-[11px] text-muted-foreground">
                        {formatDateTime(entry.createdAt)}
                      </time>
                    </div>

                    {(entry.oldValue != null || entry.newValue != null) && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                        <span className="rounded border border-border bg-background px-2 py-0.5 font-mono text-muted-foreground">
                          {entry.oldValue ?? "None"}
                        </span>
                        <ArrowRight
                          className="h-3 w-3 text-muted-foreground"
                          aria-hidden="true"
                        />
                        <span className="rounded border border-accent/45 bg-secondary px-2 py-0.5 font-mono font-semibold text-foreground">
                          {entry.newValue ?? "None"}
                        </span>
                      </div>
                    )}

                    {entry.description && (
                      <p className="mt-2 whitespace-pre-wrap text-xs text-muted-foreground">
                        {entry.description}
                      </p>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
