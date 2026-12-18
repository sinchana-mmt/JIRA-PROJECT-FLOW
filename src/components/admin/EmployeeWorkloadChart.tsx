"use client";

import { Users } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import type { EmployeeWorkloadItem } from "@/lib/admin-dashboard";
import { ChartCard } from "@/components/admin/ChartCard";

interface EmployeeWorkloadChartProps {
  data: EmployeeWorkloadItem[];
  totalEmployees: number;
}

/**
 * Recharts grouped bar chart comparing assigned vs completed tasks per employee.
 */
export function EmployeeWorkloadChart({
  data,
  totalEmployees,
}: EmployeeWorkloadChartProps) {
  return (
    <ChartCard
      title="Employee Workload"
      subtitle="Assigned tasks compared with completed tasks per team member"
      isEmpty={data.length === 0}
      emptyIcon={Users}
      emptyTitle="No workload assignments yet"
      emptyDescription={
        totalEmployees > 0
          ? `${totalEmployees} employee ${
              totalEmployees === 1 ? "account is" : "accounts are"
            } registered. Assigned and completed task bars will display here once task assignments are enabled.`
          : "Assigned and completed tasks per employee will display here once employees and tasks are added."
      }
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart
          data={data}
          margin={{ top: 8, right: 12, left: -12, bottom: 4 }}
        >
          <CartesianGrid strokeDasharray="3 3" stroke="#E9E2D7" vertical={false} />
          <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#211C17" }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#777168" }} />
          <Tooltip
            contentStyle={{
              borderRadius: "12px",
              borderColor: "#E9E2D7",
              backgroundColor: "#FFFFFF",
              color: "#211C17",
              fontSize: "12px",
            }}
          />
          <Legend wrapperStyle={{ fontSize: "12px" }} />
          <Bar
            dataKey="assigned"
            name="Assigned Tasks"
            fill="#211C17"
            radius={[6, 6, 0, 0]}
            barSize={18}
          />
          <Bar
            dataKey="completed"
            name="Completed Tasks"
            fill="#758E7B"
            radius={[6, 6, 0, 0]}
            barSize={18}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
