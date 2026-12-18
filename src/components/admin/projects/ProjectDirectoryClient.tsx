"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Search,
  Eye,
  Pencil,
  Archive,
  ChevronLeft,
  ChevronRight,
  FolderKanban,
  FolderPlus,
  AlertTriangle,
  Loader2,
  X,
} from "lucide-react";
import type { ProjectStatus } from "@prisma/client";
import type {
  ProjectSummary,
  ProjectStatusFilter,
  ProjectSortOption,
} from "@/lib/projects";
import { isProjectOverdue } from "@/lib/project-progress";
import {
  archiveProjectAction,
  changeProjectStatusAction,
  updateProjectProgressAction,
} from "@/app/actions/projects";
import { UserAvatar } from "@/components/UserAvatar";

interface ProjectDirectoryClientProps {
  projects: ProjectSummary[];
  totalCount: number;
  totalPages: number;
  currentPage: number;
  initialQuery: string;
  initialStatus: ProjectStatusFilter;
  initialSort: ProjectSortOption;
}

function formatDate(date: Date | null): string {
  if (!date) return "—";
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

/**
 * Interactive project directory with search, status filtering, sorting,
 * pagination, completion progress bars, and archive confirmation dialog.
 */
export function ProjectDirectoryClient({
  projects,
  totalCount,
  totalPages,
  currentPage,
  initialQuery,
  initialStatus,
  initialSort,
}: ProjectDirectoryClientProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [searchInput, setSearchInput] = useState(initialQuery);
  const [archiveTarget, setArchiveTarget] = useState<ProjectSummary | null>(
    null
  );
  const [archiveError, setArchiveError] = useState<string | null>(null);
  const [progressDrafts, setProgressDrafts] = useState<Record<string, string>>({});
  const [rowStatusFeedback, setRowStatusFeedback] = useState<string | null>(null);
  const [rowActionError, setRowActionError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const updateUrl = (params: {
    q?: string;
    status?: ProjectStatusFilter;
    sort?: ProjectSortOption;
    page?: number;
  }) => {
    const next = new URLSearchParams();
    const q = params.q !== undefined ? params.q.trim() : initialQuery;
    const status = params.status ?? initialStatus;
    const sort = params.sort ?? initialSort;
    const page = params.page ?? 1;

    if (q) next.set("q", q);
    if (status !== "all") next.set("status", status);
    if (sort !== "newest") next.set("sort", sort);
    if (page > 1) next.set("page", String(page));

    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
  };

  const handleSearchSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    updateUrl({ q: searchInput, page: 1 });
  };

  const handleStatusChange = (projectId: string, nextStatus: ProjectStatus) => {
    setRowActionError(null);
    setRowStatusFeedback(null);
    startTransition(async () => {
      const res = await changeProjectStatusAction(projectId, nextStatus);
      if (!res.success) {
        setRowActionError(res.error ?? "Unable to update project status.");
        return;
      }
      setRowStatusFeedback("Project status saved.");
      router.refresh();
    });
  };

  const handleProgressSave = (project: ProjectSummary) => {
    const raw = progressDrafts[project.id] ?? String(project.progress);
    const val = Number(raw);
    if (!Number.isFinite(val) || val < 0 || val > 100 || !Number.isInteger(val)) {
      setRowActionError("Progress must be an integer from 0 to 100.");
      setRowStatusFeedback(null);
      return;
    }
    setRowActionError(null);
    setRowStatusFeedback(null);
    startTransition(async () => {
      const res = await updateProjectProgressAction(project.id, val);
      if (!res.success) {
        setRowActionError(res.error ?? "Unable to update project progress.");
        return;
      }
      setRowStatusFeedback(`Saved ${project.name} progress (${val}%).`);
      router.refresh();
    });
  };

  const handleConfirmArchive = () => {
    if (!archiveTarget) return;
    setArchiveError(null);
    startTransition(async () => {
      const res = await archiveProjectAction(archiveTarget.id);
      if (!res.success) {
        setArchiveError(res.error ?? "Unable to archive project.");
        return;
      }
      setArchiveTarget(null);
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      {/* Search, Filter & Sort Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center"
        >
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search projects by name or description..."
              aria-label="Search projects"
              className="w-full rounded-xl border border-border bg-background py-2 pr-3 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
          >
            Search
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter by project status"
            value={initialStatus}
            onChange={(e) =>
              updateUrl({
                status: e.target.value as ProjectStatusFilter,
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="PLANNING">Planning</option>
            <option value="ACTIVE">Active</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="ON_HOLD">On Hold</option>
            <option value="COMPLETED">Completed</option>
            <option value="ARCHIVED">Archived</option>
          </select>

          <select
            aria-label="Sort projects"
            value={initialSort}
            onChange={(e) =>
              updateUrl({
                sort: e.target.value as ProjectSortOption,
                page: 1,
              })
            }
            className="rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="newest">Newest Created</option>
            <option value="oldest">Oldest Created</option>
            <option value="deadline_asc">Nearest Deadline</option>
            <option value="deadline_desc">Farthest Deadline</option>
            <option value="name_asc">Name (A–Z)</option>
            <option value="name_desc">Name (Z–A)</option>
          </select>
        </div>
      </div>

      {rowActionError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/35 bg-destructive/12 px-4 py-2.5 text-xs font-medium text-destructive"
        >
          {rowActionError}
        </div>
      )}

      {rowStatusFeedback && (
        <div
          role="status"
          className="rounded-xl border border-success/35 bg-success/12 px-4 py-2.5 text-xs font-medium text-success"
        >
          {rowStatusFeedback}
        </div>
      )}

      {/* Empty State */}
      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-white px-6 py-14 text-center shadow-xs">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-accent">
            <FolderKanban className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 text-base font-bold text-foreground">
            {initialQuery || initialStatus !== "all"
              ? "No projects match your filters"
              : "No projects created yet"}
          </h3>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
            {initialQuery || initialStatus !== "all"
              ? "Try adjusting your search query or status filter."
              : "Create your first project to organize team members, set deadlines, and track task completion."}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            {(initialQuery || initialStatus !== "all") && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  router.push(pathname);
                }}
                className="rounded-xl border border-border bg-white px-4 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
              >
                Reset Filters
              </button>
            )}
            <Link
              href="/admin/projects/new"
              className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs"
            >
              <FolderPlus className="h-4 w-4" aria-hidden="true" />
              Create Project
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-border bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-border bg-background text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  <tr>
                    <th className="px-4 py-3.5">Sl. No.</th>
                    <th className="px-4 py-3.5">Project Name</th>
                    <th className="px-4 py-3.5">Description</th>
                    <th className="px-4 py-3.5">Team Members</th>
                    <th className="px-4 py-3.5">Start Date</th>
                    <th className="px-4 py-3.5">Deadline</th>
                    <th className="px-4 py-3.5">Progress</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {projects.map((project, index) => {
                    const serialNo = (currentPage - 1) * 10 + index + 1;
                    const overdue = isProjectOverdue(
                      project.deadline,
                      project.status
                    );
                    const draftValue =
                      progressDrafts[project.id] ?? String(project.progress);
                    const previewPct = Math.min(
                      100,
                      Math.max(0, Number(draftValue) || 0)
                    );

                    return (
                      <tr
                        key={project.id}
                        className="transition-colors hover:bg-background"
                      >
                        <td className="px-4 py-3.5 font-mono text-xs font-semibold text-muted-foreground">
                          {serialNo}
                        </td>

                        <td className="max-w-[180px] px-4 py-3.5">
                          <Link
                            href={`/admin/projects/${project.id}`}
                            className="block truncate font-semibold text-foreground hover:text-accent"
                          >
                            {project.name}
                          </Link>
                        </td>

                        <td className="max-w-[220px] px-4 py-3.5">
                          <p className="line-clamp-2 text-xs text-muted-foreground">
                            {project.description ?? "No description provided"}
                          </p>
                        </td>

                        <td className="px-4 py-3.5">
                          {project.members.length === 0 ? (
                            <span className="text-xs text-muted-foreground/80">
                              Unassigned
                            </span>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <div className="flex -space-x-2">
                                {project.members.slice(0, 3).map((m) => (
                                  <UserAvatar
                                    key={m.id}
                                    name={m.name}
                                    email={m.email}
                                    image={m.image}
                                    size="sm"
                                  />
                                ))}
                              </div>
                              <span className="text-xs font-medium text-muted-foreground">
                                {project.members.length}
                              </span>
                            </div>
                          )}
                        </td>

                        <td className="whitespace-nowrap px-4 py-3.5 text-xs text-muted-foreground">
                          {formatDate(project.startDate)}
                        </td>

                        <td
                          className={`whitespace-nowrap px-4 py-3.5 text-xs ${
                            overdue
                              ? "font-semibold text-destructive"
                              : "text-foreground/85"
                          }`}
                        >
                          {formatDate(project.deadline)}
                          {overdue ? " (Overdue)" : ""}
                        </td>

                        <td className="min-w-[175px] px-4 py-3.5">
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              aria-label={`Progress percentage for ${project.name}`}
                              value={draftValue}
                              onChange={(e) =>
                                setProgressDrafts((prev) => ({
                                  ...prev,
                                  [project.id]: e.target.value,
                                }))
                              }
                              className="w-16 rounded-lg border border-border bg-white px-2 py-1 font-mono text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
                            />
                            <span className="text-xs text-muted-foreground">%</span>
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleProgressSave(project)}
                              className="rounded-lg border border-border bg-background px-2 py-1 text-[11px] font-semibold text-foreground hover:border-accent/60 hover:bg-secondary disabled:opacity-50"
                            >
                              Save
                            </button>
                          </div>
                          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                            <div
                              className="h-full rounded-full bg-accent transition-all"
                              style={{ width: `${previewPct}%` }}
                            />
                          </div>
                        </td>

                        <td className="px-4 py-3.5">
                          <select
                            aria-label={`Status for ${project.name}`}
                            value={project.status}
                            disabled={isPending}
                            onChange={(e) =>
                              handleStatusChange(
                                project.id,
                                e.target.value as ProjectStatus
                              )
                            }
                            className="rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-semibold text-foreground focus:border-accent focus:outline-none disabled:opacity-50"
                          >
                            <option value="PLANNING">Planning</option>
                            <option value="ACTIVE">Active</option>
                            <option value="IN_PROGRESS">In Progress</option>
                            <option value="ON_HOLD">On Hold</option>
                            <option value="COMPLETED">Completed</option>
                            <option value="ARCHIVED">Archived</option>
                          </select>
                        </td>

                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1.5">
                            <Link
                              href={`/admin/projects/${project.id}`}
                              title="View project details"
                              className="rounded-lg border border-border p-1.5 text-muted-foreground hover:border-accent/60 hover:bg-secondary hover:text-foreground"
                            >
                              <Eye className="h-4 w-4" aria-hidden="true" />
                            </Link>
                            <Link
                              href={`/admin/projects/${project.id}/edit`}
                              title="Edit project"
                              className="rounded-lg border border-border p-1.5 text-muted-foreground hover:border-accent/60 hover:bg-secondary hover:text-foreground"
                            >
                              <Pencil className="h-4 w-4" aria-hidden="true" />
                            </Link>
                            {project.status !== "ARCHIVED" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setArchiveError(null);
                                  setArchiveTarget(project);
                                }}
                                title="Archive project"
                                className="rounded-lg border border-border p-1.5 text-muted-foreground hover:border-warning/45 hover:bg-warning/15 hover:text-foreground"
                              >
                                <Archive className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {projects.map((project, index) => {
              const serialNo = (currentPage - 1) * 10 + index + 1;
              const overdue = isProjectOverdue(project.deadline, project.status);
              const draftValue =
                progressDrafts[project.id] ?? String(project.progress);
              const previewPct = Math.min(
                100,
                Math.max(0, Number(draftValue) || 0)
              );

              return (
                <div
                  key={project.id}
                  className="rounded-2xl border border-border bg-white p-4 shadow-xs"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <span className="font-mono text-[11px] font-semibold text-muted-foreground">
                        #{serialNo}
                      </span>
                      <Link
                        href={`/admin/projects/${project.id}`}
                        className="block truncate text-sm font-bold text-foreground"
                      >
                        {project.name}
                      </Link>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                        {project.description ?? "No description provided"}
                      </p>
                    </div>
                    <select
                      aria-label={`Status for ${project.name}`}
                      value={project.status}
                      disabled={isPending}
                      onChange={(e) =>
                        handleStatusChange(
                          project.id,
                          e.target.value as ProjectStatus
                        )
                      }
                      className="rounded-lg border border-border bg-white px-2 py-1 text-[11px] font-semibold text-foreground"
                    >
                      <option value="PLANNING">Planning</option>
                      <option value="ACTIVE">Active</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="ON_HOLD">On Hold</option>
                      <option value="COMPLETED">Completed</option>
                      <option value="ARCHIVED">Archived</option>
                    </select>
                  </div>

                  <div className="mt-3 space-y-2 rounded-xl bg-background p-3 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Members</span>
                      <span className="font-medium text-foreground">
                        {project.members.length} assigned
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Start / Deadline</span>
                      <span
                        className={
                          overdue
                            ? "font-semibold text-destructive"
                            : "font-medium text-foreground"
                        }
                      >
                        {formatDate(project.startDate)} → {formatDate(project.deadline)}
                      </span>
                    </div>
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">Progress</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={draftValue}
                            onChange={(e) =>
                              setProgressDrafts((prev) => ({
                                ...prev,
                                [project.id]: e.target.value,
                              }))
                            }
                            className="w-14 rounded-lg border border-border bg-white px-2 py-0.5 font-mono text-xs"
                          />
                          <span>%</span>
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleProgressSave(project)}
                            className="rounded-lg border border-border bg-white px-2 py-0.5 text-[11px] font-semibold"
                          >
                            Save
                          </button>
                        </div>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full bg-accent"
                          style={{ width: `${previewPct}%` }}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-end gap-2 border-t border-border pt-3">
                    <Link
                      href={`/admin/projects/${project.id}`}
                      className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-foreground/85"
                    >
                      View
                    </Link>
                    <Link
                      href={`/admin/projects/${project.id}/edit`}
                      className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-foreground/85"
                    >
                      Edit
                    </Link>
                    {project.status !== "ARCHIVED" && (
                      <button
                        type="button"
                        onClick={() => {
                          setArchiveError(null);
                          setArchiveTarget(project);
                        }}
                        className="rounded-lg border border-warning/45 bg-warning/15 px-2.5 py-1 text-xs font-semibold text-foreground"
                      >
                        Archive
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-border bg-white px-4 py-3 text-xs text-muted-foreground shadow-xs sm:flex-row">
            <p>
              Showing page{" "}
              <span className="font-semibold text-foreground">{currentPage}</span>{" "}
              of{" "}
              <span className="font-semibold text-foreground">{totalPages}</span>{" "}
              ({totalCount} total {totalCount === 1 ? "project" : "projects"})
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => updateUrl({ page: currentPage - 1 })}
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-3 py-1.5 font-semibold text-foreground/85 hover:bg-background disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Previous
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => updateUrl({ page: currentPage + 1 })}
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-3 py-1.5 font-semibold text-foreground/85 hover:bg-background disabled:cursor-not-allowed disabled:opacity-45"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </>
      )}

      {/* Archive Confirmation Modal */}
      {archiveTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-primary/50 backdrop-blur-xs"
            onClick={isPending ? undefined : () => setArchiveTarget(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-border bg-white p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setArchiveTarget(null)}
              disabled={isPending}
              aria-label="Close dialog"
              className="absolute top-4 right-4 rounded-lg p-1.5 text-muted-foreground/80 hover:bg-secondary"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-warning/15 text-warning">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-foreground">
              Archive Project?
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Archiving{" "}
              <span className="font-semibold text-foreground">
                {archiveTarget.name}
              </span>{" "}
              sets its status to <code className="font-mono">ARCHIVED</code>{" "}
              while preserving all tasks, comments, and activity history.
            </p>
            {archiveError && (
              <p className="mt-3 rounded-lg bg-destructive/12 p-2.5 text-xs text-destructive">
                {archiveError}
              </p>
            )}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setArchiveTarget(null)}
                disabled={isPending}
                className="rounded-xl border border-border px-4 py-2 text-sm font-semibold text-foreground/85 hover:bg-background"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmArchive}
                disabled={isPending}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-warning px-4 py-2 text-sm font-semibold text-white hover:bg-warning/15 disabled:opacity-60"
              >
                {isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Archiving...
                  </>
                ) : (
                  "Confirm Archive"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
