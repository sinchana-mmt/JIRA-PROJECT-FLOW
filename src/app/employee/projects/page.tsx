import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { Role } from "@prisma/client";
import { FolderKanban, Calendar, ListChecks, ArrowRight } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { listProjects } from "@/lib/projects";
import { isProjectOverdue } from "@/lib/project-progress";
import { ProjectStatusBadge } from "@/components/admin/projects/ProjectStatusBadge";

export const metadata: Metadata = {
  title: "My Projects — Employee | ProjectFlow",
  description: "Projects assigned to you.",
};

function formatDate(date: Date | null): string {
  if (!date) return "Not set";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

async function EmployeeProjectsContent() {
  const employee = await requireRole(Role.EMPLOYEE);
  const result = await listProjects({
    page: 1,
    pageSize: 50,
    viewer: { id: employee.id, role: employee.role },
  });

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          My Projects
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Projects you are currently assigned to collaborate on.
        </p>
      </div>

      {result.projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-white px-6 py-14 text-center shadow-xs">
          <FolderKanban className="h-8 w-8 text-accent" aria-hidden="true" />
          <h3 className="mt-3 text-base font-bold text-foreground">
            No assigned projects yet
          </h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            When an administrator assigns you to a project, it will appear here
            with progress and deadlines.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {result.projects.map((project) => {
            const overdue = isProjectOverdue(project.deadline, project.status);
            return (
              <article
                key={project.id}
                className="flex flex-col justify-between rounded-2xl border border-border bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-accent/60 hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      href={`/employee/projects/${project.id}`}
                      className="text-base font-bold text-foreground hover:text-accent"
                    >
                      {project.name}
                    </Link>
                    <ProjectStatusBadge status={project.status} />
                  </div>

                  <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted-foreground">
                    {project.description ?? "No description provided."}
                  </p>
                </div>

                <div className="mt-5 space-y-3 border-t border-border pt-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                      <ListChecks className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                      {project.completedTaskCount}/{project.taskCount} tasks done
                    </span>
                    <span className="font-mono font-bold text-accent">
                      {project.completionPercentage}%
                    </span>
                  </div>

                  <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-accent"
                      style={{ width: `${project.completionPercentage}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between pt-1 text-xs">
                    <span
                      className={`inline-flex items-center gap-1 ${
                        overdue ? "font-semibold text-destructive" : "text-muted-foreground"
                      }`}
                    >
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      Due: {formatDate(project.deadline)}
                    </span>

                    <Link
                      href={`/employee/projects/${project.id}`}
                      className="inline-flex items-center gap-1 font-semibold text-accent hover:text-foreground"
                    >
                      Open
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function EmployeeProjectsPage() {
  return (
    <Suspense
      fallback={
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          <div className="h-52 animate-pulse rounded-2xl bg-secondary" />
          <div className="h-52 animate-pulse rounded-2xl bg-secondary" />
        </div>
      }
    >
      <EmployeeProjectsContent />
    </Suspense>
  );
}
