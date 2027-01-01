"use client";

import { useRouter } from "next/navigation";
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
  basePath?: "/admin/projects" | "/employee/projects";
  compact?: boolean;
}

export function ProjectProgressChart({
  data,
  basePath = "/admin/projects",
  compact = false,
}: ProjectProgressChartProps) {
  const router = useRouter();

  return (
    <ChartCard
      title="Project Progress"
      isEmpty={data.length === 0}
      emptyIcon={FolderKanban}
      emptyTitle="No project records yet"
      compact={compact}
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 4, right: 16, left: 4, bottom: 2 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#E9E2D7" horizontal={false} />
          <XAxis
            type="number"
            domain={[0, 100]}
            tickFormatter={(v) => `${v}%`}
            tick={{ fontSize: 10, fill: "#777168" }}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={100}
            tick={{ fontSize: 10, fill: "#211C17" }}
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
            barSize={16}
            className="cursor-pointer"
            onClick={(entry) => {
              const id = (entry as unknown as { id?: string })?.id;
              if (id) router.push(`${basePath}/${id}`);
            }}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
