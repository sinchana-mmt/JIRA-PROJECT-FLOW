"use client";

import { useActionState, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { Role, TaskPriority, TaskStatus } from "@prisma/client";
import {
  Calendar,
  CheckCircle2,
  Link2,
  ListChecks,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  X,
} from "lucide-react";
import {
  createSubtaskAction,
  toggleStoryProgressSyncAction,
  toggleSubtaskStatusAction,
  updateStoryDetailsAction,
  updateStoryProgressAction,
  type TaskFormState,
} from "@/app/actions/tasks";
import type { StorySubtaskItem } from "@/lib/tasks";
import {
  TaskPriorityBadge,
  TaskStatusBadge,
} from "@/components/admin/tasks/TaskBadges";
import { SearchableEmployeeSelect } from "@/components/shared/SearchableEmployeeSelect";

interface StoryInteractiveSectionProps {
  role: Role;
  task: {
    id: string;
    issueKey: string;
    title: string;
    description: string | null;
    status: TaskStatus;
    priority: TaskPriority;
    progress: number;
    syncProgressWithSubtasks: boolean;
    startDate: Date | null;
    dueDate: Date | null;
    reviewNote: string | null;
    assigneeId: string | null;
    parentTask: { id: string; issueKey: string; title: string } | null;
  };
  projectMembers: Array<{
    id: string;
    name: string | null;
    email: string;
  }>;
  subtasks: StorySubtaskItem[];
  canEditStory: boolean;
  overdue: boolean;
  showProgress?: boolean;
  cardFooter?: ReactNode;
}

function toDateInput(date: Date | null): string {
  if (!date) return "";
  return new Date(date).toISOString().slice(0, 10);
}

export function StoryMainAndProgressSection({
  role,
  task,
  projectMembers,
  subtasks,
  canEditStory,
  overdue,
  showProgress = true,
  cardFooter,
}: StoryInteractiveSectionProps) {
  const router = useRouter();
  const baseTaskPath = role === "ADMIN" ? "/admin/tasks" : "/employee/tasks";

  const [isEditingStory, setIsEditingStory] = useState(false);
  const [editAssigneeId, setEditAssigneeId] = useState(task.assigneeId ?? "");
  const [editProgress, setEditProgress] = useState<number>(task.progress);
  const [editSync, setEditSync] = useState<boolean>(
    task.syncProgressWithSubtasks
  );

  const [quickProgressDraft, setQuickProgressDraft] = useState<number | null>(
    null
  );
  const quickProgress = quickProgressDraft ?? task.progress;
  const [progressMsg, setProgressMsg] = useState<string | null>(null);
  const [progressErr, setProgressErr] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const [showAddSubtask, setShowAddSubtask] = useState(false);
  const [subtaskAssigneeId, setSubtaskAssigneeId] = useState("");
  const [subtaskErr, setSubtaskErr] = useState<string | null>(null);

  const [editState, editFormAction, isSavingEdit] = useActionState(
    async (prev: TaskFormState, fd: FormData) => {
      const res = await updateStoryDetailsAction(prev, fd);
      if (res.success) {
        setIsEditingStory(false);
        router.refresh();
      }
      return res;
    },
    {}
  );

  const [subtaskState, subtaskFormAction, isAddingSubtask] = useActionState(
    async (prev: TaskFormState, fd: FormData) => {
      const res = await createSubtaskAction(prev, fd);
      if (res.success) {
        setShowAddSubtask(false);
        setSubtaskAssigneeId("");
        router.refresh();
      }
      return res;
    },
    {}
  );

  const subtasksTotal = subtasks.length;
  const subtasksDone = subtasks.filter((s) => s.status === "DONE").length;
  const calculatedSubtaskPct =
    subtasksTotal > 0 ? Math.round((subtasksDone / subtasksTotal) * 100) : 0;

  const saveQuickProgress = () => {
    setProgressErr(null);
    setProgressMsg(null);
    startTransition(async () => {
      const res = await updateStoryProgressAction(task.id, quickProgress);
      if (!res.success) {
        setProgressErr(res.error ?? "Unable to save progress.");
        return;
      }
      setQuickProgressDraft(null);
      setProgressMsg(`Saved (${res.progress ?? quickProgress}%)`);
      router.refresh();
    });
  };

  const handleToggleSync = () => {
    setProgressErr(null);
    setProgressMsg(null);
    const nextSync = !task.syncProgressWithSubtasks;
    startTransition(async () => {
      const res = await toggleStoryProgressSyncAction(task.id, nextSync);
      if (!res.success) {
        setProgressErr(res.error ?? "Unable to update progress sync.");
        return;
      }
      setQuickProgressDraft(null);
      setProgressMsg(
        nextSync
          ? `Synced with Subtasks (${res.progress ?? calculatedSubtaskPct}%)`
          : "Manual progress mode enabled"
      );
      router.refresh();
    });
  };

  const handleSubtaskStatusChange = (subtaskId: string, nextStatus: TaskStatus) => {
    setSubtaskErr(null);
    startTransition(async () => {
      const res = await toggleSubtaskStatusAction(subtaskId, nextStatus);
      if (!res.success) {
        setSubtaskErr(res.error ?? "Unable to update subtask.");
        return;
      }
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      {/* Main Story Overview + Inline Story Editor */}
      <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="rounded-md border border-accent/45 bg-secondary px-2.5 py-0.5 font-mono text-xs font-bold text-foreground">
              {task.issueKey}
            </span>
            <TaskStatusBadge status={task.status} />
            <TaskPriorityBadge priority={task.priority} />
            {overdue && (
              <span className="inline-flex items-center gap-1 rounded-full border border-destructive/35 bg-destructive/12 px-2.5 py-0.5 text-xs font-semibold text-destructive">
                Overdue
              </span>
            )}
          </div>

          {canEditStory && (
            <button
              type="button"
              onClick={() =>
                setIsEditingStory((prev) => {
                  const next = !prev;
                  if (next) {
                    setEditAssigneeId(task.assigneeId ?? "");
                    setEditProgress(task.progress);
                    setEditSync(task.syncProgressWithSubtasks);
                  }
                  return next;
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground/85 hover:bg-secondary"
            >
              {isEditingStory ? (
                <>
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  Close Editor
                </>
              ) : (
                <>
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  Edit Story
                </>
              )}
            </button>
          )}
        </div>

        {task.parentTask && (
          <div className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
            <Link2 className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
            <span>Subtask of Story:</span>
            <Link
              href={`${baseTaskPath}/${task.parentTask.id}`}
              className="font-semibold text-foreground hover:text-accent hover:underline"
            >
              {task.parentTask.issueKey} · {task.parentTask.title}
            </Link>
          </div>
        )}

        {isEditingStory && canEditStory ? (
          <form action={editFormAction} className="mt-5 space-y-4 border-t border-border pt-4">
            <input type="hidden" name="taskId" value={task.id} />
            <input type="hidden" name="assigneeId" value={editAssigneeId} />

            <div>
              <label
                htmlFor="story-edit-title"
                className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Story Title
              </label>
              <input
                id="story-edit-title"
                name="title"
                type="text"
                required
                defaultValue={task.title}
                className="mt-1 w-full rounded-xl border border-border bg-white px-3.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="story-edit-description"
                className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Description
              </label>
              <textarea
                id="story-edit-description"
                name="description"
                rows={4}
                defaultValue={task.description ?? ""}
                className="mt-1 w-full rounded-xl border border-border bg-white px-3.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label
                  htmlFor="story-edit-status"
                  className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Status
                </label>
                <select
                  id="story-edit-status"
                  name="status"
                  defaultValue={task.status}
                  className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
                >
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="IN_REVIEW">In Review</option>
                  <option value="DONE">Done</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="story-edit-priority"
                  className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Priority
                </label>
                <select
                  id="story-edit-priority"
                  name="priority"
                  defaultValue={task.priority}
                  className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
                >
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </div>

              {showProgress ? (
                <div>
                  <label
                    htmlFor="story-edit-progress"
                    className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    Progress (%)
                  </label>
                  <input
                    id="story-edit-progress"
                    name="progress"
                    type="number"
                    min={0}
                    max={100}
                    readOnly={editSync}
                    value={editSync ? calculatedSubtaskPct : editProgress}
                    onChange={(e) =>
                      setEditProgress(
                        Math.max(0, Math.min(100, Number(e.target.value) || 0))
                      )
                    }
                    className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold text-foreground focus:border-accent focus:outline-none disabled:bg-background"
                  />
                </div>
              ) : (
                <>
                  <input type="hidden" name="progress" value={task.progress} />
                  <input
                    type="hidden"
                    name="syncProgressWithSubtasks"
                    value={task.syncProgressWithSubtasks ? "true" : "false"}
                  />
                </>
              )}

              <div className="sm:col-span-2 lg:col-span-1">
                <label
                  htmlFor="story-edit-assignee"
                  className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Assignee (Project Members)
                </label>
                <div className="mt-1">
                  <SearchableEmployeeSelect
                    id="story-edit-assignee"
                    options={projectMembers}
                    value={editAssigneeId}
                    onChange={setEditAssigneeId}
                    placeholder="Select member..."
                    emptyLabel="Unassigned"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="story-edit-start"
                  className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Start Date
                </label>
                <input
                  id="story-edit-start"
                  name="startDate"
                  type="date"
                  defaultValue={toDateInput(task.startDate)}
                  className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="story-edit-due"
                  className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Due Date
                </label>
                <input
                  id="story-edit-due"
                  name="dueDate"
                  type="date"
                  defaultValue={toDateInput(task.dueDate)}
                  className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
                />
              </div>
            </div>

            {showProgress && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground/85">
                <input
                  type="checkbox"
                  name="syncProgressWithSubtasks"
                  checked={editSync}
                  onChange={(e) => setEditSync(e.target.checked)}
                  className="h-4 w-4 rounded border-border text-accent focus:ring-ring"
                />
                Synchronize Story progress automatically with linked Subtasks (
                {calculatedSubtaskPct}%)
              </label>
            )}

            {editState.error && (
              <p className="text-xs font-medium text-destructive">
                {editState.error}
              </p>
            )}

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsEditingStory(false)}
                className="rounded-xl border border-border px-3.5 py-2 text-xs font-semibold text-foreground/85 hover:bg-background"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSavingEdit}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
              >
                {isSavingEdit ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Save Story Changes
              </button>
            </div>
          </form>
        ) : (
          <>
            <h2 className="mt-4 text-2xl font-bold tracking-tight text-foreground">
              {task.title}
            </h2>

            <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
              {task.description ?? "No description provided."}
            </p>
          </>
        )}

        {/* Story Editable Progress Bar & Percentage */}
        {showProgress && (
          <div className="mt-5 rounded-xl border border-border bg-background/70 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wide text-foreground">
                Story Progress
              </span>
              <span className="ml-2 rounded-md border border-border bg-white px-2 py-0.5 text-[10px] font-semibold text-muted-foreground">
                {task.syncProgressWithSubtasks
                  ? "Synced with Subtasks"
                  : "Manual Progress"}
              </span>
            </div>
            <span className="font-mono text-base font-extrabold text-foreground">
              {task.progress}%
            </span>
          </div>

          <div
            className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-white border border-border/60"
            role="progressbar"
            aria-label="Story progress"
            aria-valuenow={task.progress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: `${task.progress}%` }}
            />
          </div>

          {canEditStory && (
            <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3">
              {!task.syncProgressWithSubtasks ? (
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative flex items-center">
                    <input
                      type="number"
                      aria-label="Story progress percentage"
                      min={0}
                      max={100}
                      value={quickProgress}
                      disabled={isPending}
                      onChange={(e) =>
                        setQuickProgressDraft(
                          Math.max(0, Math.min(100, Number(e.target.value) || 0))
                        )
                      }
                      className="w-20 rounded-lg border border-border bg-white py-1 pr-6 pl-2.5 text-center font-mono text-xs font-semibold text-foreground focus:border-accent focus:outline-none"
                    />
                    <span className="pointer-events-none absolute right-2 text-[11px] font-semibold text-muted-foreground">
                      %
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={isPending || quickProgress === task.progress}
                    onClick={saveQuickProgress}
                    className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-50"
                  >
                    {isPending ? (
                      <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                    ) : (
                      <Save className="h-3 w-3" aria-hidden="true" />
                    )}
                    Save Progress
                  </button>
                </div>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  Progress automatically mirrors Subtask completion (
                  {subtasksDone} of {subtasksTotal} subtasks done).
                </p>
              )}

              <button
                type="button"
                disabled={isPending}
                onClick={handleToggleSync}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-white px-2.5 py-1.5 text-[11px] font-semibold text-foreground/85 hover:bg-secondary disabled:opacity-50"
              >
                <RefreshCw className="h-3 w-3 text-accent" aria-hidden="true" />
                {task.syncProgressWithSubtasks
                  ? "Switch to Manual Progress"
                  : "Sync with Subtasks"}
              </button>
            </div>
          )}

          {progressErr && (
            <p className="mt-2 text-xs font-medium text-destructive">{progressErr}</p>
          )}
          {progressMsg && (
            <p className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-success">
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              {progressMsg}
            </p>
          )}
          </div>
        )}

        {task.reviewNote && (
          <div className="mt-5 rounded-xl border border-warning/45 bg-warning/15 p-4 text-xs text-foreground">
            <p className="font-semibold">Latest Review Feedback</p>
            <p className="mt-1 whitespace-pre-wrap">{task.reviewNote}</p>
          </div>
        )}

        {cardFooter}
      </section>

      {/* Linked Subtasks Card */}
      {!task.parentTask && (
        <section className="rounded-2xl border border-border bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <ListChecks className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
                <h3 className="text-base font-bold text-foreground">
                  Linked Subtasks ({subtasksDone}/{subtasksTotal})
                </h3>
              </div>
              {showProgress && (
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Calculated Subtask progress: {calculatedSubtaskPct}% completed
                  {!task.syncProgressWithSubtasks &&
                    " (kept separate from manual Story progress)"}
                </p>
              )}
            </div>

            {canEditStory && (
              <button
                type="button"
                onClick={() => setShowAddSubtask((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-secondary"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                {showAddSubtask ? "Cancel" : "Add Subtask"}
              </button>
            )}
          </div>

          {showProgress && subtasksTotal > 0 && (
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-background">
              <div
                className="h-full rounded-full bg-success transition-all"
                style={{ width: `${calculatedSubtaskPct}%` }}
              />
            </div>
          )}

          {showAddSubtask && canEditStory && (
            <form
              action={subtaskFormAction}
              className="mt-4 space-y-3 rounded-xl border border-border bg-background p-4"
            >
              <input type="hidden" name="parentTaskId" value={task.id} />
              <input type="hidden" name="assigneeId" value={subtaskAssigneeId} />

              <div>
                <label
                  htmlFor="subtask-title"
                  className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                >
                  Subtask Title
                </label>
                <input
                  id="subtask-title"
                  name="title"
                  type="text"
                  required
                  placeholder="Describe deliverable subtask..."
                  className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Assignee
                  </label>
                  <div className="mt-1">
                    <SearchableEmployeeSelect
                      id="subtask-assignee"
                      options={projectMembers}
                      value={subtaskAssigneeId}
                      onChange={setSubtaskAssigneeId}
                      placeholder="Select member..."
                      emptyLabel="Unassigned"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="subtask-priority"
                    className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    Priority
                  </label>
                  <select
                    id="subtask-priority"
                    name="priority"
                    defaultValue="MEDIUM"
                    className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="subtask-due"
                    className="block text-xs font-semibold uppercase tracking-wide text-muted-foreground"
                  >
                    Due Date
                  </label>
                  <div className="relative mt-1">
                    <Calendar
                      className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground"
                      aria-hidden="true"
                    />
                    <input
                      id="subtask-due"
                      name="dueDate"
                      type="date"
                      className="w-full rounded-xl border border-border bg-white py-2 pr-2.5 pl-8 text-xs text-foreground focus:border-accent focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {subtaskState.error && (
                <p className="text-xs font-medium text-destructive">
                  {subtaskState.error}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isAddingSubtask}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
                >
                  {isAddingSubtask && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  )}
                  Create Subtask
                </button>
              </div>
            </form>
          )}

          {subtaskErr && (
            <p className="mt-2 text-xs font-medium text-destructive">{subtaskErr}</p>
          )}

          {subtasks.length === 0 ? (
            <p className="mt-4 rounded-xl border border-dashed border-border bg-background px-4 py-5 text-center text-xs text-muted-foreground">
              No linked subtasks yet.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-border">
              {subtasks.map((sub) => (
                <li
                  key={sub.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 text-xs"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-2.5">
                    {canEditStory && (
                      <input
                        type="checkbox"
                        checked={sub.status === "DONE"}
                        disabled={isPending}
                        aria-label={`Mark ${sub.issueKey} done`}
                        onChange={(e) =>
                          handleSubtaskStatusChange(
                            sub.id,
                            e.target.checked ? "DONE" : "TODO"
                          )
                        }
                        className="h-4 w-4 rounded border-border text-accent focus:ring-ring"
                      />
                    )}
                    <div className="min-w-0">
                      <Link
                        href={`${baseTaskPath}/${sub.id}`}
                        className={`font-semibold hover:text-accent hover:underline ${
                          sub.status === "DONE"
                            ? "line-through text-muted-foreground"
                            : "text-foreground"
                        }`}
                      >
                        <span className="mr-1.5 font-mono text-[11px] text-muted-foreground">
                          {sub.issueKey}
                        </span>
                        {sub.title}
                      </Link>
                      {sub.assignee && (
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          {sub.assignee.name ?? sub.assignee.email}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <TaskPriorityBadge priority={sub.priority} />
                    {canEditStory ? (
                      <select
                        aria-label={`Status for ${sub.issueKey}`}
                        value={sub.status}
                        disabled={isPending}
                        onChange={(e) =>
                          handleSubtaskStatusChange(
                            sub.id,
                            e.target.value as TaskStatus
                          )
                        }
                        className="rounded-lg border border-border bg-white px-2 py-1 text-[11px] font-semibold text-foreground focus:border-accent focus:outline-none"
                      >
                        <option value="TODO">To Do</option>
                        <option value="IN_PROGRESS">In Progress</option>
                        <option value="IN_REVIEW">In Review</option>
                        <option value="DONE">Done</option>
                      </select>
                    ) : (
                      <TaskStatusBadge status={sub.status} />
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
