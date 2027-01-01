"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { ProjectStatus } from "@prisma/client";
import { FolderKanban, ArrowRight } from "lucide-react";
import { ProjectStatusBadge } from "@/components/admin/projects/ProjectStatusBadge";

export interface EmployeeDashboardProjectItem {
  id: string;
  name: string;
  status: ProjectStatus;
  deadlineLabel: string;
  totalTasks: number;
  completedTasks: number;
  completionPercentage: number;
}

interface EmployeeDashboardProjectsProps {
  projects: EmployeeDashboardProjectItem[];
}

export function EmployeeDashboardProjects({
  projects,
}: EmployeeDashboardProjectsProps) {
  const [statusFilter, setStatusFilter] = useState<"ALL" | ProjectStatus>("ALL");

  const filteredProjects = useMemo(() => {
    if (statusFilter === "ALL") return projects;
    return projects.filter((p) => p.status === statusFilter);
  }, [projects, statusFilter]);

  return (
    <section
      aria-label="Projects and Progress Control"
      className="flex min-h-0 flex-1 flex-col rounded-2xl border border-border bg-white p-4 shadow-xs"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FolderKanban className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
          <h2 className="text-sm font-bold text-foreground">
            Projects &amp; Progress Control
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter assigned projects by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | ProjectStatus)
            }
            className="rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs font-semibold text-foreground focus:border-accent focus:bg-white focus:outline-none"
          >
            <option value="ALL">All</option>
            <option value="PLANNING">Planning</option>
            <option value="ACTIVE">Active</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="COMPLETED">Completed</option>
          </select>

          <Link
            href="/employee/projects"
            className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-2.5 py-1.5 text-xs font-semibold text-foreground/85 hover:bg-background"
          >
            All
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {filteredProjects.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background p-6 text-center">
          <FolderKanban className="h-6 w-6 text-accent" aria-hidden="true" />
          <p className="mt-2 text-xs font-semibold text-foreground">
            {projects.length === 0
              ? "No projects assigned yet"
              : "No matching projects"}
          </p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto pr-1 space-y-2.5">
          {filteredProjects.map((project) => (
            <Link
              key={project.id}
              href={`/employee/projects/${project.id}`}
              className="block rounded-xl border border-border bg-background/70 p-3 transition-colors hover:border-accent/60 hover:bg-white"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="truncate text-xs font-bold text-foreground">
                  {project.name}
                </span>
                <ProjectStatusBadge status={project.status} />
              </div>

              <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                <span>
                  {project.completedTasks}/{project.totalTasks} tasks ·{" "}
                  {project.deadlineLabel}
                </span>
                <span className="font-mono font-bold text-accent">
                  {project.completionPercentage}%
                </span>
              </div>

              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className="h-full rounded-full bg-accent transition-all"
                  style={{ width: `${project.completionPercentage}%` }}
                />
              </div>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
