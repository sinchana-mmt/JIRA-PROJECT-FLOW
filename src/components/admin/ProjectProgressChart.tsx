"use client";

import { FolderKanban } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import type { ProjectProgressItem } from "@/lib/admin-dashboard";
import { ChartCard } from "@/components/admin/ChartCard";

interface ProjectProgressChartProps {
  data: ProjectProgressItem[];
}

/**
 * Recharts bar chart displaying project completion percentages from live project records.
 */
export function ProjectProgressChart({ data }: ProjectProgressChartProps) {
  return (
    <ChartCard
      title="Project Progress"
      subtitle="Completion percentage across active projects"
      isEmpty={data.length === 0}
      emptyIcon={FolderKanban}
      emptyTitle="No project records yet"
      emptyDescription="Project completion percentages will display here once the Project database model and project creation are added."
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 8, right: 20, left: 8, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#E9E2D7" horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 100]}
            tickFormatter={(v) => `${v}%`}
            tick={{ fontSize: 11, fill: "#777168" }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={110}
            tick={{ fontSize: 11, fill: "#211C17" }}
          />
          <Tooltip
            formatter={(value) => [`${value}%`, "Completion"]}
            contentStyle={{
              borderRadius: "12px",
              borderColor: "#E9E2D7",
              backgroundColor: "#FFFFFF",
              color: "#211C17",
              fontSize: "12px",
            }}
          />
          <Bar
            dataKey="completion"
            fill="#D6AD59"
            radius={[0, 6, 6, 0]}
            barSize={20}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
