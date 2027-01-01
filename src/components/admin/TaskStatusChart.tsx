"use client";

import { useRouter } from "next/navigation";
import { PieChart as PieChartIcon } from "lucide-react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
} from "recharts";
import type { TaskStatusItem } from "@/lib/admin-dashboard";
import { ChartCard } from "@/components/admin/ChartCard";

interface TaskStatusChartProps {
  data: TaskStatusItem[];
}

/**
 * Interactive Recharts donut chart displaying task distribution across To Do,
 * In Progress, In Review, and Done. Clicking a slice navigates to filtered tasks.
 */
export function TaskStatusChart({ data }: TaskStatusChartProps) {
  const router = useRouter();
  const total = data.reduce((sum, item) => sum + item.count, 0);

  return (
    <ChartCard
      title="Task Status Breakdown"
      subtitle="Click a slice to filter tasks by status"
      isEmpty={total === 0}
      emptyIcon={PieChartIcon}
      emptyTitle="No task status data yet"
      emptyDescription="Task counts across To Do, In Progress, In Review, and Done will appear here once tasks are created."
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <PieChart>
          <Pie
            data={data}
            dataKey="count"
            nameKey="status"
            cx="50%"
            cy="46%"
            innerRadius={52}
            outerRadius={80}
            paddingAngle={3}
            className="cursor-pointer outline-none"
            onClick={(_, index) => {
              const target = data[index];
              if (target?.key) {
                router.push(`/admin/tasks?status=${target.key}`);
              }
            }}
          >
            {data.map((entry) => (
              <Cell
                key={entry.status}
                fill={entry.color}
                className="cursor-pointer transition-opacity hover:opacity-85"
              />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              borderRadius: "12px",
              borderColor: "#E9E2D7",
              backgroundColor: "#FFFFFF",
              color: "#211C17",
              fontSize: "12px",
            }}
          />
          <Legend
            verticalAlign="bottom"
            iconType="circle"
            wrapperStyle={{ fontSize: "12px", cursor: "pointer" }}
            onClick={(entry) => {
              const found = data.find((d) => d.status === entry.value);
              if (found?.key) {
                router.push(`/admin/tasks?status=${found.key}`);
              }
            }}
          />
        </PieChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
