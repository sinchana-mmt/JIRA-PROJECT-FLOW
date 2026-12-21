"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { TaskStatus } from "@prisma/client";
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertCircle,
  Calendar,
  GripVertical,
  ArrowRight,
  Lock,
  Loader2,
} from "lucide-react";
import type { EmployeeKanbanTaskItem as EmployeeTaskItem } from "@/lib/employee-portal";
import {
  canEmployeeTransitionStatus,
  isTaskOverdue,
} from "@/lib/task-utils";
import { employeeUpdateTaskStatusAction } from "@/app/actions/tasks";
import { TaskPriorityBadge } from "@/components/admin/tasks/TaskBadges";

interface EmployeeKanbanBoardProps {
  initialTasks: EmployeeTaskItem[];
}

const COLUMNS: Array<{
  status: TaskStatus;
  title: string;
  dotClass: string;
  hint: string;
}> = [
  {
    status: "TODO",
    title: "To Do",
    dotClass: "bg-muted-foreground",
    hint: "Drag to In Progress to start",
  },
  {
    status: "IN_PROGRESS",
    title: "In Progress",
    dotClass: "bg-secondary0",
    hint: "Drag to In Review when ready",
  },
  {
    status: "IN_REVIEW",
    title: "In Review",
    dotClass: "bg-primary",
    hint: "Awaiting admin approval",
  },
  {
    status: "DONE",
    title: "Done",
    dotClass: "bg-success",
    hint: "Approved by administrator",
  },
];

function formatDate(date: Date | null): string {
  if (!date) return "No due date";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(date));
}

function KanbanCardContent({
  task,
  isDragging = false,
  onQuickAdvance,
  isPending,
}: {
  task: EmployeeTaskItem;
  isDragging?: boolean;
  onQuickAdvance?: (taskId: string, nextStatus: TaskStatus) => void;
  isPending?: boolean;
}) {
  const overdue = isTaskOverdue(task.dueDate, task.status);
  const canStart = task.status === "TODO";
  const canSubmit = task.status === "IN_PROGRESS";

  return (
    <div
      className={`rounded-xl border bg-white p-3.5 transition-shadow ${
        isDragging
          ? "border-accent shadow-xl ring-2 ring-ring/20"
          : "border-border shadow-2xs hover:border-accent/60 hover:shadow-sm"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <Link
          href={`/employee/tasks/${task.id}`}
          className="font-mono text-[11px] font-bold text-accent hover:underline"
        >
          {task.issueKey}
        </Link>
        <TaskPriorityBadge priority={task.priority} />
      </div>

      <Link
        href={`/employee/tasks/${task.id}`}
        className="mt-2 block text-xs font-bold leading-snug text-foreground hover:text-accent"
      >
        {task.title}
      </Link>

      <p className="mt-1.5 truncate text-[11px] font-medium text-muted-foreground">
        {task.project.name}
      </p>

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-border pt-2.5 text-[11px]">
        <span
          className={`inline-flex items-center gap-1 ${
            overdue ? "font-semibold text-destructive" : "text-muted-foreground"
          }`}
        >
          <Calendar className="h-3 w-3" aria-hidden="true" />
          {formatDate(task.dueDate)}
        </span>

        {onQuickAdvance && (canStart || canSubmit) && (
          <button
            type="button"
            disabled={isPending}
            onClick={(e) => {
              e.stopPropagation();
              onQuickAdvance(
                task.id,
                canStart ? "IN_PROGRESS" : "IN_REVIEW"
              );
            }}
            className="inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-0.5 text-[10px] font-semibold text-foreground hover:bg-accent/20 disabled:opacity-50"
          >
            {canStart ? "Start" : "Submit"}
            <ArrowRight className="h-2.5 w-2.5" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}

function DraggableKanbanCard({
  task,
  onQuickAdvance,
  isPending,
}: {
  task: EmployeeTaskItem;
  onQuickAdvance: (taskId: string, nextStatus: TaskStatus) => void;
  isPending: boolean;
}) {
  const canDrag = task.status === "TODO" || task.status === "IN_PROGRESS";
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({
      id: task.id,
      disabled: !canDrag,
      data: { task },
    });

  const style = transform
    ? {
        transform: CSS.Translate.toString(transform),
      }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`relative ${isDragging ? "opacity-35" : ""}`}
    >
      {canDrag && (
        <button
          type="button"
          {...listeners}
          {...attributes}
          aria-label={`Drag ${task.issueKey}`}
          className="absolute top-3 right-2.5 z-10 cursor-grab rounded p-1 text-muted-foreground/60 hover:bg-secondary hover:text-muted-foreground active:cursor-grabbing"
        >
          <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      )}
      <div className={canDrag ? "pr-5" : ""}>
        <KanbanCardContent
          task={task}
          onQuickAdvance={onQuickAdvance}
          isPending={isPending}
        />
      </div>
    </div>
  );
}

function DroppableKanbanColumn({
  status,
  title,
  dotClass,
  hint,
  tasks,
  onQuickAdvance,
  isPending,
}: {
  status: TaskStatus;
  title: string;
  dotClass: string;
  hint: string;
  tasks: EmployeeTaskItem[];
  onQuickAdvance: (taskId: string, nextStatus: TaskStatus) => void;
  isPending: boolean;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  const isLockedColumn = status === "DONE";

  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-[420px] flex-col rounded-2xl border p-3.5 transition-colors ${
        isOver
          ? "border-accent bg-secondary"
          : "border-border bg-secondary"
      }`}
    >
      <div className="mb-3 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${dotClass}`} />
          <h3 className="text-xs font-bold uppercase tracking-wider text-foreground">
            {title}
          </h3>
          {isLockedColumn && (
            <Lock
              className="h-3 w-3 text-muted-foreground/80"
              aria-label="Admin approval required"
            />
          )}
        </div>
        <span className="rounded-md bg-white px-2 py-0.5 font-mono text-xs font-bold text-foreground/85 shadow-2xs">
          {tasks.length}
        </span>
      </div>

      <p className="mb-3 px-1 text-[11px] text-muted-foreground">{hint}</p>

      <div className="flex-1 space-y-2.5">
        {tasks.length === 0 ? (
          <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-border/80 bg-white/50 p-3 text-center text-[11px] text-muted-foreground/80">
            No tasks in {title}
          </div>
        ) : (
          tasks.map((task) => (
            <DraggableKanbanCard
              key={task.id}
              task={task}
              onQuickAdvance={onQuickAdvance}
              isPending={isPending}
            />
          ))
        )}
      </div>
    </div>
  );
}

/**
 * Interactive 4-column dnd-kit Kanban board with optimistic updates,
 * server workflow validation, and rollback on failure.
 */
export function EmployeeKanbanBoard({
  initialTasks,
}: EmployeeKanbanBoardProps) {
  const router = useRouter();
  const [tasks, setTasks] = useState<EmployeeTaskItem[]>(initialTasks);
  const [activeTask, setActiveTask] = useState<EmployeeTaskItem | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor)
  );

  const moveTask = (taskId: string, nextStatus: TaskStatus) => {
    const target = tasks.find((t) => t.id === taskId);
    if (!target || target.status === nextStatus) return;

    if (!canEmployeeTransitionStatus(target.status, nextStatus)) {
      setErrorMessage(
        nextStatus === "DONE"
          ? "Only administrators can approve and mark tasks as Done after review."
          : `Invalid transition from ${target.status} to ${nextStatus}. Tasks move from To Do → In Progress → In Review.`
      );
      return;
    }

    setErrorMessage(null);
    const previousTasks = tasks;

    // Optimistic column move
    setTasks((prev) =>
      prev.map((item) =>
        item.id === taskId ? { ...item, status: nextStatus } : item
      )
    );

    startTransition(async () => {
      try {
        const res = await employeeUpdateTaskStatusAction(taskId, nextStatus);
        if (!res.success) {
          setTasks(previousTasks);
          setErrorMessage(
            res.error ?? "Unable to update task status. Reverted change."
          );
          return;
        }
        router.refresh();
      } catch {
        setTasks(previousTasks);
        setErrorMessage(
          "Network or server error updating task status. Original state restored."
        );
      }
    });
  };

  const handleDragStart = (event: DragStartEvent) => {
    const dragged = tasks.find((t) => t.id === String(event.active.id)) ?? null;
    setActiveTask(dragged);
    setErrorMessage(null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveTask(null);
    const { active, over } = event;
    if (!over) return;

    const nextStatus = String(over.id) as TaskStatus;
    moveTask(String(active.id), nextStatus);
  };

  return (
    <div className="space-y-4">
      {errorMessage && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-destructive/35 bg-destructive/12 p-3.5 text-xs text-destructive"
        >
          <div className="flex items-start gap-2">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-destructive"
              aria-hidden="true"
            />
            <p>{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="font-semibold text-destructive hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {isPending && (
        <div className="inline-flex items-center gap-2 rounded-lg bg-secondary px-3 py-1.5 text-xs font-medium text-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          Saving workflow update...
        </div>
      )}

      <DndContext
        sensors={sensors}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLUMNS.map((col) => (
            <DroppableKanbanColumn
              key={col.status}
              status={col.status}
              title={col.title}
              dotClass={col.dotClass}
              hint={col.hint}
              tasks={tasks.filter((t) => t.status === col.status)}
              onQuickAdvance={moveTask}
              isPending={isPending}
            />
          ))}
        </div>

        <DragOverlay>
          {activeTask ? (
            <div className="w-64">
              <KanbanCardContent task={activeTask} isDragging />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </div>
  );
}
