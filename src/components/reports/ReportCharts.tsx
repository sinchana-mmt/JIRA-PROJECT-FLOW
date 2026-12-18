"use client";

import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Flag,
  FolderKanban,
  PieChart as PieChartIcon,
  Users,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ChartCard } from "@/components/admin/ChartCard";
import type {
  CompletionTrendPoint,
  EmployeeWorkloadReportRow,
  OverdueTrendPoint,
  PriorityDistributionItem,
  ProjectPerformanceReportRow,
  StatusDistributionItem,
} from "@/lib/reports-types";

export function CompletionTrendChart({
  data,
}: {
  data: CompletionTrendPoint[];
}) {
  const hasValues = data.some((d) => d.completed > 0 || d.created > 0);

  return (
    <ChartCard
      title="Task Completion Over Time"
      subtitle="Tasks created vs. completed across the selected date range"
      isEmpty={!hasValues}
      emptyIcon={CheckCircle2}
      emptyTitle="No task activity in range"
      emptyDescription="Created and completed task trends will appear here once tasks fall within the selected date window."
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
          <defs>
            <linearGradient id="completedFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#758E7B" stopOpacity={0.28} />
              <stop offset="95%" stopColor="#758E7B" stopOpacity={0} />
            </linearGradient>
            <linearGradient id="createdFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#D6AD59" stopOpacity={0.25} />
              <stop offset="95%" stopColor="#D6AD59" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="#E9E2D7" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#777168" }} />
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
          <Area
            type="monotone"
            dataKey="created"
            name="Created"
            stroke="#211C17"
            strokeWidth={2}
            fill="url(#createdFill)"
          />
          <Area
            type="monotone"
            dataKey="completed"
            name="Completed"
            stroke="#758E7B"
            strokeWidth={2}
            fill="url(#completedFill)"
          />
        </AreaChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function OverdueTrendChart({ data }: { data: OverdueTrendPoint[] }) {
  const hasValues = data.some((d) => d.newlyOverdue > 0 || d.openOverdue > 0);

  return (
    <ChartCard
      title="Overdue Task Trends"
      subtitle="Open overdue tasks and deadlines missed per interval"
      isEmpty={!hasValues}
      emptyIcon={AlertTriangle}
      emptyTitle="No overdue tasks in range"
      emptyDescription="Tasks whose due dates passed without completion during this timeframe will display here."
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <LineChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E9E2D7" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#777168" }} />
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
          <Line
            type="monotone"
            dataKey="openOverdue"
            name="Open Overdue"
            stroke="#B96B59"
            strokeWidth={2.2}
            dot={{ r: 3 }}
          />
          <Line
            type="monotone"
            dataKey="newlyOverdue"
            name="Missed Due Date"
            stroke="#D6AD59"
            strokeWidth={2}
            dot={{ r: 2.5 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function ProjectComparisonChart({
  data,
}: {
  data: ProjectPerformanceReportRow[];
}) {
  const chartData = data.slice(0, 10).map((p) => ({
    name:
      p.projectName.length > 18
        ? `${p.projectName.slice(0, 16)}...`
        : p.projectName,
    completion: p.completionPercentage,
    completed: p.completedTasks,
    pending: p.pendingTasks,
  }));

  return (
    <ChartCard
      title="Project Progress Comparison"
      subtitle="Completion percentage across filtered projects"
      isEmpty={chartData.length === 0}
      emptyIcon={FolderKanban}
      emptyTitle="No projects match filter"
      emptyDescription="Adjust the date range or project filter to compare completion rates."
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart
          data={chartData}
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
            width={118}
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
            name="Completion %"
            fill="#D6AD59"
            radius={[0, 6, 6, 0]}
            barSize={18}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function EmployeeWorkloadComparisonChart({
  data,
}: {
  data: EmployeeWorkloadReportRow[];
}) {
  const chartData = data
    .filter((row) => row.assignedTasks > 0)
    .slice(0, 12)
    .map((row) => ({
      name:
        row.employeeName.length > 14
          ? `${row.employeeName.slice(0, 12)}...`
          : row.employeeName,
      completed: row.completedTasks,
      pending: row.pendingTasks,
      overdue: row.overdueTasks,
    }));

  return (
    <ChartCard
      title="Employee Workload Distribution"
      subtitle="Completed, open pending, and overdue tasks per team member"
      isEmpty={chartData.length === 0}
      emptyIcon={Users}
      emptyTitle="No employee assignments in range"
      emptyDescription="Employee task distribution bars will render once tasks in this filter range are assigned."
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={chartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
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
            dataKey="completed"
            name="Completed"
            fill="#758E7B"
            radius={[6, 6, 0, 0]}
            barSize={16}
          />
          <Bar
            dataKey="pending"
            name="Pending"
            fill="#211C17"
            radius={[6, 6, 0, 0]}
            barSize={16}
          />
          <Bar
            dataKey="overdue"
            name="Overdue"
            fill="#B96B59"
            radius={[6, 6, 0, 0]}
            barSize={16}
          />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function TasksByStatusReportChart({
  data,
}: {
  data: StatusDistributionItem[];
}) {
  const total = data.reduce((sum, item) => sum + item.count, 0);

  return (
    <ChartCard
      title="Tasks by Status"
      subtitle="Share of tasks across workflow stages"
      isEmpty={total === 0}
      emptyIcon={PieChartIcon}
      emptyTitle="No status data in range"
      emptyDescription="Workflow distribution across To Do, In Progress, In Review, and Done will appear here."
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <PieChart>
          <Pie
            data={data.filter((d) => d.count > 0)}
            dataKey="count"
            nameKey="label"
            innerRadius={56}
            outerRadius={88}
            paddingAngle={3}
          >
            {data
              .filter((d) => d.count > 0)
              .map((entry) => (
                <Cell key={entry.status} fill={entry.color} />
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
          <Legend wrapperStyle={{ fontSize: "12px" }} />
        </PieChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function TasksByPriorityReportChart({
  data,
}: {
  data: PriorityDistributionItem[];
}) {
  const total = data.reduce((sum, item) => sum + item.count, 0);

  return (
    <ChartCard
      title="Tasks by Priority"
      subtitle="Task volume across Low, Medium, High, and Urgent priorities"
      isEmpty={total === 0}
      emptyIcon={Flag}
      emptyTitle="No priority data in range"
      emptyDescription="Task priority breakdown will populate once tasks match the active filters."
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E9E2D7" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#211C17" }} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#777168" }} />
          <Tooltip
            formatter={(value) => [value, "Tasks"]}
            contentStyle={{
              borderRadius: "12px",
              borderColor: "#E9E2D7",
              backgroundColor: "#FFFFFF",
              color: "#211C17",
              fontSize: "12px",
            }}
          />
          <Bar dataKey="count" name="Tasks" radius={[6, 6, 0, 0]} barSize={32}>
            {data.map((entry) => (
              <Cell key={entry.priority} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

export function ReportChartSectionHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-secondary text-accent">
        <BarChart3 className="h-4.5 w-4.5" aria-hidden="true" />
      </div>
      <div>
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </div>
    </div>
  );
}
