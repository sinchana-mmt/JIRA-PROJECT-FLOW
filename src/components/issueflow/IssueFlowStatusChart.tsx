"use client";

import { useRouter } from "next/navigation";
import { PieChart as PieChartIcon } from "lucide-react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
} from "recharts";
import type { CustomerIssueStatus } from "@prisma/client";
import { ChartCard } from "@/components/admin/ChartCard";

export interface IssueFlowPieStats {
  total: number;
  open: number;
  pending: number;
  inProgress: number;
  closed: number;
}

interface IssueFlowSlice {
  key: CustomerIssueStatus;
  status: string;
  count: number;
  color: string;
}

interface IssueFlowStatusChartProps {
  stats: IssueFlowPieStats;
  basePath: "/admin/issueflow" | "/employee/issueflow";
  compact?: boolean;
}

export function IssueFlowStatusChart({
  stats,
  basePath,
  compact = false,
}: IssueFlowStatusChartProps) {
  const router = useRouter();

  const slices: IssueFlowSlice[] = [
    { key: "OPEN", status: "Open", count: stats.open, color: "#D6AD59" },
    { key: "PENDING", status: "Pending", count: stats.pending, color: "#C87D55" },
    {
      key: "IN_PROGRESS",
      status: "In Progress",
      count: stats.inProgress,
      color: "#211C17",
    },
    { key: "CLOSED", status: "Closed", count: stats.closed, color: "#758E7B" },
  ];

  const nonZeroSlices = slices.filter((slice) => slice.count > 0);
  const total = stats.total;

  const navigateToStatus = (statusKey: CustomerIssueStatus) => {
    router.push(`${basePath}?status=${statusKey}`);
  };

  return (
    <ChartCard
      title="IssueFlow Issues by Status"
      isEmpty={total === 0}
      emptyIcon={PieChartIcon}
      emptyTitle="No IssueFlow issues yet"
      compact={compact}
    >
      <div className="flex h-full flex-col justify-between gap-2">
        <div className="min-h-0 flex-1">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <PieChart>
              <Pie
                data={nonZeroSlices}
                dataKey="count"
                nameKey="status"
                cx="50%"
                cy="50%"
                innerRadius={compact ? 38 : 48}
                outerRadius={compact ? 62 : 78}
                paddingAngle={nonZeroSlices.length > 1 ? 3 : 0}
                className="cursor-pointer outline-none"
                onClick={(_, index) => {
                  const target = nonZeroSlices[index];
                  if (target) navigateToStatus(target.key);
                }}
              >
                {nonZeroSlices.map((entry) => (
                  <Cell
                    key={entry.key}
                    fill={entry.color}
                    className="cursor-pointer transition-opacity hover:opacity-85"
                  />
                ))}
              </Pie>
              <Tooltip
                formatter={(value, name) => {
                  const numeric = Number(value ?? 0);
                  const pct = total > 0 ? Math.round((numeric / total) * 100) : 0;
                  return [`${numeric} (${pct}%)`, String(name ?? "")];
                }}
                contentStyle={{
                  borderRadius: "12px",
                  borderColor: "#E9E2D7",
                  backgroundColor: "#FFFFFF",
                  color: "#211C17",
                  fontSize: "12px",
                }}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-4 gap-1.5 pt-1">
          {slices.map((slice) => {
            const pct = total > 0 ? Math.round((slice.count / total) * 100) : 0;
            return (
              <button
                key={slice.key}
                type="button"
                onClick={() => navigateToStatus(slice.key)}
                title={`View ${slice.status} IssueFlow issues`}
                className="flex flex-col items-center rounded-xl border border-border bg-background px-1.5 py-1 text-center transition-colors hover:border-accent/70 hover:bg-secondary/60 cursor-pointer"
              >
                <span className="flex items-center gap-1 text-[10px] font-semibold text-foreground">
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: slice.color }}
                    aria-hidden="true"
                  />
                  <span className="truncate">{slice.status}</span>
                </span>
                <span className="text-[10px] font-mono text-muted-foreground">
                  {slice.count} ({pct}%)
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </ChartCard>
  );
}
