"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock3,
  Flag,
  FolderKanban,
  Info,
  ListChecks,
  Loader2,
  Percent,
} from "lucide-react";
import {
  CompletionTrendChart,
  OverdueTrendChart,
  TasksByPriorityReportChart,
  TasksByStatusReportChart,
} from "@/components/reports/ReportCharts";
import type {
  EmployeeSelfReportData,
  ReportDatePreset,
} from "@/lib/reports-types";

export function EmployeeWorkloadClient({
  data,
}: {
  data: EmployeeSelfReportData;
}) {
  const router = useRouter();
  const [range, setRange] = useState<ReportDatePreset>(data.range.preset);
  const [from, setFrom] = useState(data.range.from);
  const [to, setTo] = useState(data.range.to);

  function applyRange(nextPreset: ReportDatePreset, nextFrom = from, nextTo = to) {
    const qs = new URLSearchParams({ range: nextPreset });
    if (nextPreset === "custom" && nextFrom && nextTo) {
      qs.set("from", nextFrom);
      qs.set("to", nextTo);
    }
    router.push(`/employee/reports?${qs.toString()}`);
  }

  const cards = [
    {
      label: "Assigned Projects",
      value: data.summary.assignedProjects,
      icon: FolderKanban,
      tone: "bg-secondary text-accent",
    },
    {
      label: "My Tasks in Range",
      value: data.summary.totalTasks,
      icon: ListChecks,
      tone: "bg-secondary text-foreground/85",
    },
    {
      label: "Completed",
      value: data.summary.completedTasks,
      icon: CheckCircle2,
      tone: "bg-success/12 text-success",
    },
    {
      label: "Pending",
      value: data.summary.pendingTasks,
      icon: Clock3,
      tone: "bg-warning/15 text-warning",
    },
    {
      label: "In Progress",
      value: data.summary.inProgressTasks,
      icon: Loader2,
      tone: "bg-secondary text-accent",
    },
    {
      label: "Overdue",
      value: data.summary.overdueTasks,
      icon: AlertTriangle,
      tone: "bg-destructive/12 text-destructive",
    },
    {
      label: "High / Urgent",
      value: data.summary.highPriorityTasks,
      icon: Flag,
      tone: "bg-warning/15 text-warning",
    },
    {
      label: "Completion Rate",
      value: `${data.summary.completionRate}%`,
      icon: Percent,
      tone: "bg-secondary text-accent",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-border bg-white p-5 shadow-xs">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-foreground">
              My Personal Workload &amp; Task Summary
            </h1>
            <p className="mt-1 text-xs text-muted-foreground">
              Scoped strictly to tasks assigned to{" "}
              <span className="font-semibold text-foreground">
                {data.employeeName}
              </span>{" "}
              for {data.range.label} ({data.range.from} to {data.range.to}).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Calendar className="mr-1 h-4 w-4 text-accent" aria-hidden="true" />
            {(
              [
                { id: "7d", label: "Last 7 days" },
                { id: "30d", label: "Last 30 days" },
                { id: "90d", label: "Last 90 days" },
                { id: "custom", label: "Custom" },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setRange(preset.id);
                  if (preset.id !== "custom") {
                    applyRange(preset.id);
                  }
                }}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${
                  range === preset.id
                    ? "bg-primary text-white"
                    : "border border-border bg-background text-foreground/85 hover:bg-secondary"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {range === "custom" && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              applyRange("custom", from, to);
            }}
            className="mt-4 flex flex-wrap items-end gap-3 border-t border-border pt-4"
          >
            <div>
              <label
                htmlFor="emp-from-date"
                className="mb-1 block text-xs font-semibold text-muted-foreground"
              >
                From
              </label>
              <input
                id="emp-from-date"
                type="date"
                required
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="rounded-xl border border-border px-3 py-1.5 text-xs text-foreground"
              />
            </div>
            <div>
              <label
                htmlFor="emp-to-date"
                className="mb-1 block text-xs font-semibold text-muted-foreground"
              >
                To
              </label>
              <input
                id="emp-to-date"
                type="date"
                required
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="rounded-xl border border-border px-3 py-1.5 text-xs text-foreground"
              />
            </div>
            <button
              type="submit"
              className="rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:bg-primary/90"
            >
              Apply Range
            </button>
          </form>
        )}

        <div className="mt-4 flex items-start gap-2 rounded-xl border border-border bg-secondary px-3.5 py-2.5 text-xs text-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
          <p>
            These metrics summarize your assigned task volume, priority mix, and upcoming deadlines so you can plan your work. They reflect assignment counts rather than personal productivity.
          </p>
        </div>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="flex items-center justify-between rounded-2xl border border-border bg-white p-5 shadow-xs"
            >
              <div>
                <p className="text-xs font-semibold text-muted-foreground">
                  {card.label}
                </p>
                <p className="mt-1.5 text-2xl font-bold text-foreground">
                  {card.value}
                </p>
              </div>
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.tone}`}
              >
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
            </div>
          );
        })}
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <CompletionTrendChart data={data.completionTrend} />
        <OverdueTrendChart data={data.overdueTrend} />
        <TasksByStatusReportChart data={data.tasksByStatus} />
        <TasksByPriorityReportChart data={data.tasksByPriority} />
      </div>
    </div>
  );
}
