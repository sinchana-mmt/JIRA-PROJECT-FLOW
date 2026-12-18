"use client";

import { useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ProjectStatus } from "@prisma/client";
import { FolderKanban, ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";
import type { AdminDashboardProjectItem } from "@/lib/admin-dashboard";
import {
  changeProjectStatusAction,
  updateProjectProgressAction,
} from "@/app/actions/projects";
import { ProjectStatusBadge } from "@/components/admin/projects/ProjectStatusBadge";

interface AdminDashboardProjectsProps {
  projects: AdminDashboardProjectItem[];
}

export function AdminDashboardProjects({
  projects,
}: AdminDashboardProjectsProps) {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<"ALL" | ProjectStatus>("ALL");
  const [progressDrafts, setProgressDrafts] = useState<Record<string, string>>(
    {}
  );
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const filteredProjects = useMemo(() => {
    if (statusFilter === "ALL") return projects;
    return projects.filter((p) => p.status === statusFilter);
  }, [projects, statusFilter]);

  const handleSaveProgress = (project: AdminDashboardProjectItem) => {
    const raw = progressDrafts[project.id] ?? String(project.progress);
    const val = Number(raw);
    if (!Number.isFinite(val) || !Number.isInteger(val) || val < 0 || val > 100) {
      setErrorMessage("Progress percentage must be a whole number from 0 to 100.");
      setSavedMessage(null);
      return;
    }

    setErrorMessage(null);
    setSavedMessage(null);
    startTransition(async () => {
      const res = await updateProjectProgressAction(project.id, val);
      if (!res.success) {
        setErrorMessage(res.error ?? "Unable to save progress.");
        return;
      }
      setSavedMessage(`Updated "${project.name}" progress to ${val}%.`);
      router.refresh();
    });
  };

  const handleStatusChange = (
    project: AdminDashboardProjectItem,
    nextStatus: ProjectStatus
  ) => {
    setErrorMessage(null);
    setSavedMessage(null);
    startTransition(async () => {
      const res = await changeProjectStatusAction(project.id, nextStatus);
      if (!res.success) {
        setErrorMessage(res.error ?? "Unable to update project status.");
        return;
      }
      setSavedMessage(`Updated "${project.name}" status to ${nextStatus.replaceAll("_", " ")}.`);
      router.refresh();
    });
  };

  return (
    <section
      aria-label="Projects Overview"
      className="rounded-2xl border border-border bg-white p-5 shadow-xs"
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-foreground">
            Projects &amp; Progress Control
          </h2>
          <p className="text-xs text-muted-foreground">
            Filter projects by status and update completion progress (0–100%)
            directly in PostgreSQL.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter dashboard projects by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | ProjectStatus)
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground focus:border-accent focus:bg-white focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="PLANNING">Planning</option>
            <option value="ACTIVE">Active</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="COMPLETED">Completed</option>
            <option value="ARCHIVED">Archived</option>
          </select>

          <Link
            href="/admin/projects"
            className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
          >
            Project Directory
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-3 flex items-center gap-2 rounded-xl border border-destructive/35 bg-destructive/12 px-3.5 py-2 text-xs text-destructive"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {savedMessage && (
        <div
          role="status"
          className="mb-3 flex items-center gap-2 rounded-xl border border-success/35 bg-success/12 px-3.5 py-2 text-xs text-success"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{savedMessage}</span>
        </div>
      )}

      {filteredProjects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-background p-8 text-center">
          <FolderKanban
            className="mx-auto h-6 w-6 text-accent"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-semibold text-foreground">
            {projects.length === 0
              ? "No projects created yet"
              : "No projects match the selected status"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {projects.length === 0
              ? "Launch a project from Quick Actions or Projects to track progress."
              : "Select a different status filter above."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-border bg-background text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              <tr>
                <th className="px-3 py-3">Sl. No.</th>
                <th className="px-3 py-3">Project Name</th>
                <th className="px-3 py-3">Team / Tasks</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-3 py-3">Progress (0–100%)</th>
                <th className="px-3 py-3">Deadline</th>
                <th className="px-3 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredProjects.map((project, idx) => {
                const draft =
                  progressDrafts[project.id] ?? String(project.progress);
                const pct = Math.min(100, Math.max(0, Number(draft) || 0));

                return (
                  <tr key={project.id} className="hover:bg-background/70">
                    <td className="px-3 py-3 font-mono font-semibold text-muted-foreground">
                      {idx + 1}
                    </td>
                    <td className="max-w-[220px] px-3 py-3">
                      <Link
                        href={`/admin/projects/${project.id}`}
                        className="block truncate font-semibold text-foreground hover:text-accent"
                      >
                        {project.name}
                      </Link>
                      {project.description && (
                        <p className="mt-0.5 line-clamp-1 text-[11px] text-muted-foreground">
                          {project.description}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3 text-muted-foreground">
                      {project.membersCount} members · {project.taskCount} tasks
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label={`Change status for ${project.name}`}
                          value={project.status}
                          disabled={isPending}
                          onChange={(e) =>
                            handleStatusChange(
                              project,
                              e.target.value as ProjectStatus
                            )
                          }
                          className="rounded-lg border border-border bg-white px-2 py-1 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
                        >
                          <option value="PLANNING">Planning</option>
                          <option value="ACTIVE">Active</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="ON_HOLD">On Hold</option>
                          <option value="COMPLETED">Completed</option>
                          <option value="ARCHIVED">Archived</option>
                        </select>
                        <ProjectStatusBadge status={project.status} />
                      </div>
                    </td>
                    <td className="min-w-[190px] px-3 py-3">
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          aria-label={`Edit progress percentage for ${project.name}`}
                          value={draft}
                          onChange={(e) =>
                            setProgressDrafts((prev) => ({
                              ...prev,
                              [project.id]: e.target.value,
                            }))
                          }
                          className="w-16 rounded-lg border border-border bg-white px-2 py-1 font-mono text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
                        />
                        <span className="text-muted-foreground">%</span>
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleSaveProgress(project)}
                          className="rounded-lg border border-border bg-secondary px-2.5 py-1 text-[11px] font-semibold text-foreground hover:bg-accent/20 disabled:opacity-50"
                        >
                          Save
                        </button>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-accent transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-muted-foreground">
                      {project.deadline ?? "No deadline"}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <Link
                        href={`/admin/projects/${project.id}`}
                        className="font-semibold text-accent hover:underline"
                      >
                        Open
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
