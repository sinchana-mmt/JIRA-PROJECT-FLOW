"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { TaskPriority, TodoStatus } from "@prisma/client";
import {
  Plus,
  Check,
  Pencil,
  Trash2,
  Calendar,
  ListTodo,
  Loader2,
  X,
  Search,
  StickyNote,
} from "lucide-react";
import type { PersonalTodoItem } from "@/lib/employee-portal";
import {
  createTodoAction,
  deleteTodoAction,
  toggleTodoAction,
  updateTodoAction,
  updateTodoStatusAction,
  type TodoActionState,
} from "@/app/actions/todo";

interface PersonalTodoClientProps {
  todos: PersonalTodoItem[];
}

const INITIAL_STATE: TodoActionState = {};

const PRIORITY_STYLES: Record<TaskPriority, { label: string; cls: string }> = {
  LOW: {
    label: "Low",
    cls: "border-border bg-background text-muted-foreground",
  },
  MEDIUM: {
    label: "Medium",
    cls: "border-accent/40 bg-secondary text-foreground",
  },
  HIGH: {
    label: "High",
    cls: "border-warning/45 bg-warning/15 text-foreground",
  },
  URGENT: {
    label: "Urgent",
    cls: "border-destructive/40 bg-destructive/12 text-destructive",
  },
};

const STATUS_LABELS: Record<TodoStatus, string> = {
  PENDING: "Pending",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
};

function formatDate(date: Date | null): string {
  if (!date) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}

function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

function toDateInput(date: Date | null): string {
  if (!date) return "";
  return new Date(date).toISOString().slice(0, 10);
}

/**
 * Personal To-Do manager for both Admin and Employee users.
 * Supports create, edit, delete, search, priority/status filters, optional dates,
 * descriptions, notes, and a dedicated Completed section.
 */
export function PersonalTodoClient({ todos }: PersonalTodoClientProps) {
  const router = useRouter();
  const [formKey, setFormKey] = useState(0);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [createState, createFormAction, isCreating] = useActionState(
    async (prev: TodoActionState, fd: FormData) => {
      const res = await createTodoAction(prev, fd);
      if (res.success) {
        setFormKey((k) => k + 1);
        router.refresh();
      }
      return res;
    },
    INITIAL_STATE
  );
  const [updateState, updateFormAction, isUpdating] = useActionState(
    async (prev: TodoActionState, fd: FormData) => {
      const res = await updateTodoAction(prev, fd);
      if (res.success) {
        setEditingId(null);
        router.refresh();
      }
      return res;
    },
    INITIAL_STATE
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<"ALL" | TaskPriority>(
    "ALL"
  );
  const [statusFilter, setStatusFilter] = useState<"ALL" | TodoStatus>("ALL");
  const [actionError, setActionError] = useState<string | null>(null);
  const [isMutating, startTransition] = useTransition();

  const handleToggle = (todo: PersonalTodoItem) => {
    setActionError(null);
    startTransition(async () => {
      const res = await toggleTodoAction(todo.id, !todo.isCompleted);
      if (!res.success) {
        setActionError(res.error ?? "Unable to update To-Do.");
        return;
      }
      router.refresh();
    });
  };

  const handleStatusChange = (todoId: string, nextStatus: TodoStatus) => {
    setActionError(null);
    startTransition(async () => {
      const res = await updateTodoStatusAction(todoId, nextStatus);
      if (!res.success) {
        setActionError(res.error ?? "Unable to update status.");
        return;
      }
      router.refresh();
    });
  };

  const handleDelete = (todoId: string) => {
    setActionError(null);
    startTransition(async () => {
      const res = await deleteTodoAction(todoId);
      if (!res.success) {
        setActionError(res.error ?? "Unable to delete To-Do.");
        return;
      }
      router.refresh();
    });
  };

  const filteredTodos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return todos.filter((todo) => {
      if (priorityFilter !== "ALL" && todo.priority !== priorityFilter) {
        return false;
      }
      if (statusFilter !== "ALL" && todo.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        todo.title.toLowerCase().includes(q) ||
        (todo.description ?? "").toLowerCase().includes(q) ||
        (todo.notes ?? "").toLowerCase().includes(q)
      );
    });
  }, [todos, searchQuery, priorityFilter, statusFilter]);

  const activeTodos = filteredTodos.filter(
    (t) => t.status !== "COMPLETED" && !t.isCompleted
  );
  const completedTodos = filteredTodos.filter(
    (t) => t.status === "COMPLETED" || t.isCompleted
  );
  const totalCompletedCount = todos.filter(
    (t) => t.status === "COMPLETED" || t.isCompleted
  ).length;

  const renderTodoRow = (todo: PersonalTodoItem) => {
    const isEditing = editingId === todo.id;
    const isDone = todo.status === "COMPLETED" || todo.isCompleted;
    const pStyle = PRIORITY_STYLES[todo.priority] ?? PRIORITY_STYLES.MEDIUM;

    if (isEditing) {
      return (
        <li
          key={todo.id}
          className="rounded-xl border border-accent/45 bg-secondary p-4"
        >
          <form action={updateFormAction} className="space-y-3">
            <input type="hidden" name="todoId" value={todo.id} />

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">
                  Title
                </label>
                <input
                  name="title"
                  type="text"
                  required
                  defaultValue={todo.title}
                  className="w-full rounded-lg border border-border bg-white px-3 py-2 text-xs text-foreground"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">
                    Priority
                  </label>
                  <select
                    name="priority"
                    defaultValue={todo.priority}
                    className="w-full rounded-lg border border-border bg-white px-2 py-2 text-xs text-foreground"
                  >
                    <option value="LOW">Low</option>
                    <option value="MEDIUM">Medium</option>
                    <option value="HIGH">High</option>
                    <option value="URGENT">Urgent</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">
                    Status
                  </label>
                  <select
                    name="status"
                    defaultValue={todo.status}
                    className="w-full rounded-lg border border-border bg-white px-2 py-2 text-xs text-foreground"
                  >
                    <option value="PENDING">Pending</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="COMPLETED">Completed</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">
                    Date (Optional)
                  </label>
                  <input
                    name="dueDate"
                    type="date"
                    defaultValue={toDateInput(todo.dueDate)}
                    className="w-full rounded-lg border border-border bg-white px-2 py-2 text-xs text-foreground"
                  />
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">
                Description
              </label>
              <textarea
                name="description"
                rows={2}
                defaultValue={todo.description ?? ""}
                placeholder="Optional details..."
                className="w-full rounded-lg border border-border bg-white px-3 py-2 text-xs text-foreground"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold uppercase text-muted-foreground">
                Notes
              </label>
              <textarea
                name="notes"
                rows={2}
                defaultValue={todo.notes ?? ""}
                placeholder="Personal notes..."
                className="w-full rounded-lg border border-border bg-white px-3 py-2 text-xs text-foreground"
              />
            </div>

            {updateState.error && (
              <p className="text-xs text-destructive">{updateState.error}</p>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-semibold text-muted-foreground"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Cancel
              </button>
              <button
                type="submit"
                disabled={isUpdating}
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95 disabled:opacity-60"
              >
                {isUpdating && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                )}
                Save Changes
              </button>
            </div>
          </form>
        </li>
      );
    }

    return (
      <li
        key={todo.id}
        className={`rounded-xl border p-4 transition-colors ${
          isDone
            ? "border-border bg-background/80"
            : "border-border bg-white"
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            <button
              type="button"
              disabled={isMutating}
              onClick={() => handleToggle(todo)}
              aria-label={isDone ? "Mark item pending" : "Mark item completed"}
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                isDone
                  ? "border-success bg-success text-white"
                  : "border-border bg-white hover:border-accent"
              }`}
            >
              {isDone && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            </button>

            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <p
                  className={`text-sm font-semibold ${
                    isDone
                      ? "line-through text-muted-foreground"
                      : "text-foreground"
                  }`}
                >
                  {todo.title}
                </p>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${pStyle.cls}`}
                >
                  {pStyle.label}
                </span>
                <span className="rounded-full bg-secondary px-2 py-0.5 text-[10px] font-semibold text-foreground/85">
                  {STATUS_LABELS[todo.status]}
                </span>
              </div>

              {todo.description && (
                <p className="text-xs leading-relaxed text-foreground/80 whitespace-pre-wrap">
                  {todo.description}
                </p>
              )}

              {todo.notes && (
                <div className="mt-1.5 flex items-start gap-1.5 rounded-lg border border-border bg-secondary/45 px-2.5 py-1.5 text-xs text-muted-foreground">
                  <StickyNote
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent"
                    aria-hidden="true"
                  />
                  <span className="whitespace-pre-wrap">{todo.notes}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[11px] text-muted-foreground">
                {todo.dueDate && (
                  <span className="inline-flex items-center gap-1 font-medium text-accent">
                    <Calendar className="h-3 w-3" aria-hidden="true" />
                    Date: {formatDate(todo.dueDate)}
                  </span>
                )}
                <span>Created: {formatDateTime(todo.createdAt)}</span>
                <span>Updated: {formatDateTime(todo.updatedAt)}</span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-start">
            <select
              aria-label={`Change status for ${todo.title}`}
              value={todo.status}
              disabled={isMutating}
              onChange={(e) =>
                handleStatusChange(todo.id, e.target.value as TodoStatus)
              }
              className="rounded-lg border border-border bg-white px-2 py-1 text-[11px] font-semibold text-foreground focus:border-accent focus:outline-none"
            >
              <option value="PENDING">Pending</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="COMPLETED">Completed</option>
            </select>

            <button
              type="button"
              disabled={isMutating}
              onClick={() => setEditingId(todo.id)}
              title="Edit item"
              className="rounded-lg border border-border p-1.5 text-muted-foreground hover:border-accent/60 hover:bg-secondary hover:text-foreground"
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <button
              type="button"
              disabled={isMutating}
              onClick={() => handleDelete(todo.id)}
              title="Delete item"
              className="rounded-lg border border-border p-1.5 text-muted-foreground hover:border-destructive/35 hover:bg-destructive/12 hover:text-destructive"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </li>
    );
  };

  return (
    <div className="space-y-6">
      {/* Add Personal To-Do Card */}
      <section className="rounded-2xl border border-border bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-foreground">
              Add Personal Item
            </h3>
            <p className="text-xs text-muted-foreground">
              Private reminders visible only to you, separate from team tasks.
            </p>
          </div>
          <span className="rounded-md bg-secondary px-2.5 py-1 font-mono text-xs font-semibold text-foreground">
            {totalCompletedCount}/{todos.length} completed
          </span>
        </div>

        <form key={formKey} action={createFormAction} className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sm:col-span-2">
              <label
                htmlFor="todo-title"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Title
              </label>
              <input
                id="todo-title"
                name="title"
                type="text"
                required
                placeholder="What do you need to get done?"
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="todo-priority"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Priority
              </label>
              <select
                id="todo-priority"
                name="priority"
                defaultValue="MEDIUM"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-accent focus:bg-white focus:outline-none"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
                <option value="URGENT">Urgent</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="todo-date"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Date (Optional)
              </label>
              <input
                id="todo-date"
                name="dueDate"
                type="date"
                aria-label="Optional due date"
                className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="todo-description"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Description (Optional)
              </label>
              <textarea
                id="todo-description"
                name="description"
                rows={2}
                placeholder="Add extra context or checklist details..."
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="todo-notes"
                className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted-foreground"
              >
                Notes (Optional)
              </label>
              <textarea
                id="todo-notes"
                name="notes"
                rows={2}
                placeholder="Private notes or reminders..."
                className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2">
              <label
                htmlFor="todo-status"
                className="text-xs font-semibold text-muted-foreground"
              >
                Initial Status:
              </label>
              <select
                id="todo-status"
                name="status"
                defaultValue="PENDING"
                className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground focus:border-accent focus:bg-white focus:outline-none"
              >
                <option value="PENDING">Pending</option>
                <option value="IN_PROGRESS">In Progress</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={isCreating}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95 disabled:opacity-60"
            >
              {isCreating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              Add To-Do
            </button>
          </div>

          {createState.error && (
            <p className="text-xs text-destructive">{createState.error}</p>
          )}
        </form>
      </section>

      {/* Search & Filters Bar */}
      <section className="flex flex-col gap-3 rounded-2xl border border-border bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-muted-foreground/80"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search To-Do items by title, description, or notes..."
            aria-label="Search personal To-Do items"
            className="w-full rounded-xl border border-border bg-background py-2 pr-3 pl-10 text-sm text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter To-Do by priority"
            value={priorityFilter}
            onChange={(e) =>
              setPriorityFilter(e.target.value as "ALL" | TaskPriority)
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="ALL">All Priorities</option>
            <option value="LOW">Low Priority</option>
            <option value="MEDIUM">Medium Priority</option>
            <option value="HIGH">High Priority</option>
            <option value="URGENT">Urgent Priority</option>
          </select>

          <select
            aria-label="Filter To-Do by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | TodoStatus)
            }
            className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold text-foreground/85 focus:border-accent focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="PENDING">Pending</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>
      </section>

      {actionError && (
        <p className="rounded-xl border border-destructive/35 bg-destructive/12 p-3 text-xs text-destructive">
          {actionError}
        </p>
      )}

      {/* Pending / Active To-Dos */}
      <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
        <h3 className="mb-4 text-base font-bold text-foreground">
          Pending &amp; Active ({activeTodos.length})
        </h3>

        {activeTodos.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border bg-background p-8 text-center">
            <ListTodo
              className="mx-auto h-7 w-7 text-accent"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-semibold text-foreground">
              {todos.length === 0
                ? "Your personal To-Do list is empty"
                : "No pending items match your filters"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Add a checklist item above or adjust your search/filter settings.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">{activeTodos.map(renderTodoRow)}</ul>
        )}
      </section>

      {/* Completed Items Section */}
      <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
        <h3 className="mb-4 text-base font-bold text-foreground">
          Completed ({completedTodos.length})
        </h3>

        {completedTodos.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-xs text-muted-foreground">
            Completed To-Do items will stay visible here for reference.
          </p>
        ) : (
          <ul className="space-y-3">{completedTodos.map(renderTodoRow)}</ul>
        )}
      </section>
    </div>
  );
}
