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
      setErrorMessage("Progress must be 0–100.");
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
      setSavedMessage(`Updated "${project.name}" to ${val}%.`);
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
        setErrorMessage(res.error ?? "Unable to update status.");
        return;
      }
      setSavedMessage(`Updated "${project.name}" status.`);
      router.refresh();
    });
  };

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
            aria-label="Filter dashboard projects by status"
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
            <option value="ARCHIVED">Archived</option>
          </select>

          <Link
            href="/admin/projects"
            className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-2.5 py-1.5 text-xs font-semibold text-foreground/85 hover:bg-background"
          >
            All
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="mb-2 flex items-center gap-2 rounded-xl border border-destructive/35 bg-destructive/12 px-3 py-1.5 text-xs text-destructive"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{errorMessage}</span>
        </div>
      )}

      {savedMessage && (
        <div
          role="status"
          className="mb-2 flex items-center gap-2 rounded-xl border border-success/35 bg-success/12 px-3 py-1.5 text-xs text-success"
        >
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{savedMessage}</span>
        </div>
      )}

      {filteredProjects.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background p-6 text-center">
          <FolderKanban className="h-6 w-6 text-accent" aria-hidden="true" />
          <p className="mt-2 text-xs font-semibold text-foreground">
            {projects.length === 0 ? "No projects yet" : "No matching projects"}
          </p>
        </div>
      ) : (
        <div className="min-h-0 flex-1 overflow-y-auto pr-1 space-y-2.5">
          {filteredProjects.map((project) => {
            const draft = progressDrafts[project.id] ?? String(project.progress);
            const pct = Math.min(100, Math.max(0, Number(draft) || 0));

            return (
              <div
                key={project.id}
                className="rounded-xl border border-border bg-background/70 p-3 transition-colors hover:border-accent/60 hover:bg-white"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/admin/projects/${project.id}`}
                      className="block truncate text-xs font-bold text-foreground hover:text-accent"
                    >
                      {project.name}
                    </Link>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {project.membersCount} members · {project.taskCount} tasks ·{" "}
                      {project.deadline ?? "No deadline"}
                    </p>
                  </div>
                  <ProjectStatusBadge status={project.status} />
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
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
                    className="rounded-lg border border-border bg-white px-2 py-1 text-[11px] font-semibold text-foreground focus:border-accent focus:outline-none"
                  >
                    <option value="PLANNING">Planning</option>
                    <option value="ACTIVE">Active</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="ON_HOLD">On Hold</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>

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
                      className="w-14 rounded-lg border border-border bg-white px-2 py-1 font-mono text-[11px] font-semibold text-foreground focus:border-accent focus:outline-none"
                    />
                    <span className="text-[11px] text-muted-foreground">%</span>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => handleSaveProgress(project)}
                      className="rounded-lg border border-border bg-secondary px-2 py-1 text-[11px] font-semibold text-foreground hover:bg-accent/20 disabled:opacity-50"
                    >
                      Save
                    </button>
                  </div>
                </div>

                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
