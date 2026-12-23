import { z } from "zod";
import { parseLabelsInput } from "@/lib/task-utils";

export const taskStatusEnum = z.enum([
  "TODO",
  "IN_PROGRESS",
  "IN_REVIEW",
  "DONE",
]);

export const taskPriorityEnum = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);

export function parseOptionalDateInput(
  raw: string | undefined
): Date | null | "INVALID" {
  const value = raw?.trim();
  if (!value) return null;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day, 23, 59, 0));
    if (
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      return "INVALID";
    }
    return date;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return "INVALID";
  }
  return parsed;
}

const baseTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Title must be at least 2 characters.")
    .max(160, "Title must be 160 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(4000, "Description must be 4000 characters or fewer.")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  projectId: z.string().trim().min(1, "Please select a project."),
  branchId: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  assigneeId: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  priority: taskPriorityEnum.default("MEDIUM"),
  status: taskStatusEnum.default("TODO"),
  startDate: z.string().optional(),
  dueDate: z.string().optional(),
  progress: z.coerce
    .number()
    .int("Progress must be a whole number.")
    .min(0, "Progress must be between 0% and 100%.")
    .max(100, "Progress must be between 0% and 100%.")
    .default(0),
  syncProgressWithSubtasks: z.boolean().default(false),
  labels: z
    .string()
    .optional()
    .transform((raw) => (raw ? parseLabelsInput(raw) : [])),
});

function validateDates(
  data: { startDate?: string; dueDate?: string },
  ctx: z.RefinementCtx
) {
  const start = parseOptionalDateInput(data.startDate);
  if (start === "INVALID") {
    ctx.addIssue({
      code: "custom",
      path: ["startDate"],
      message: "Please enter a valid start date.",
    });
  }

  const due = parseOptionalDateInput(data.dueDate);
  if (due === "INVALID") {
    ctx.addIssue({
      code: "custom",
      path: ["dueDate"],
      message: "Please enter a valid due date.",
    });
  }

  if (
    start instanceof Date &&
    due instanceof Date &&
    start.getTime() > due.getTime()
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["dueDate"],
      message: "Due date cannot be earlier than start date.",
    });
  }
}

export const createTaskSchema = baseTaskSchema
  .superRefine(validateDates)
  .transform((data) => ({
    ...data,
    startDate: parseOptionalDateInput(data.startDate) as Date | null,
    dueDate: parseOptionalDateInput(data.dueDate) as Date | null,
  }));

export const updateTaskSchema = baseTaskSchema
  .extend({
    taskId: z.string().trim().min(1, "Task ID is required."),
  })
  .superRefine(validateDates)
  .transform((data) => ({
    ...data,
    startDate: parseOptionalDateInput(data.startDate) as Date | null,
    dueDate: parseOptionalDateInput(data.dueDate) as Date | null,
  }));

export const updateStoryDetailsSchema = z
  .object({
    taskId: z.string().trim().min(1, "Story ID is required."),
    title: z
      .string()
      .trim()
      .min(2, "Story title must be at least 2 characters.")
      .max(160, "Story title must be 160 characters or fewer."),
    description: z
      .string()
      .trim()
      .max(4000, "Description must be 4000 characters or fewer.")
      .optional()
      .transform((value) => (value && value.length > 0 ? value : null)),
    status: taskStatusEnum,
    priority: taskPriorityEnum,
    progress: z.coerce
      .number()
      .int("Progress must be a whole number.")
      .min(0, "Progress must be between 0% and 100%.")
      .max(100, "Progress must be between 0% and 100%."),
    assigneeId: z
      .string()
      .trim()
      .optional()
      .transform((value) => (value && value.length > 0 ? value : null)),
    startDate: z.string().optional(),
    dueDate: z.string().optional(),
    syncProgressWithSubtasks: z.boolean().default(false),
  })
  .superRefine(validateDates)
  .transform((data) => ({
    ...data,
    startDate: parseOptionalDateInput(data.startDate) as Date | null,
    dueDate: parseOptionalDateInput(data.dueDate) as Date | null,
  }));

export const updateStoryProgressSchema = z.object({
  taskId: z.string().trim().min(1, "Story ID is required."),
  progress: z.coerce
    .number()
    .int("Progress must be a whole number.")
    .min(0, "Progress must be between 0% and 100%.")
    .max(100, "Progress must be between 0% and 100%."),
});

export const createSubtaskSchema = z
  .object({
    parentTaskId: z.string().trim().min(1, "Parent Story ID is required."),
    title: z
      .string()
      .trim()
      .min(2, "Subtask title must be at least 2 characters.")
      .max(160, "Subtask title must be 160 characters or fewer."),
    assigneeId: z
      .string()
      .trim()
      .optional()
      .transform((value) => (value && value.length > 0 ? value : null)),
    priority: taskPriorityEnum.default("MEDIUM"),
    dueDate: z.string().optional(),
  })
  .superRefine((data, ctx) => validateDates({ dueDate: data.dueDate }, ctx))
  .transform((data) => ({
    ...data,
    dueDate: parseOptionalDateInput(data.dueDate) as Date | null,
  }));

export const updateTaskDeadlineSchema = z
  .object({
    taskId: z.string().trim().min(1, "Task ID is required."),
    dueDate: z.string().optional(),
  })
  .superRefine((data, ctx) => validateDates({ dueDate: data.dueDate }, ctx))
  .transform((data) => ({
    taskId: data.taskId,
    dueDate: parseOptionalDateInput(data.dueDate) as Date | null,
  }));

export const reviewTaskSchema = z.object({
  taskId: z.string().trim().min(1, "Task ID is required."),
  decision: z.enum(["approve", "request_changes"]),
  reviewNote: z
    .string()
    .trim()
    .max(1000, "Review note must be 1000 characters or fewer.")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
});

export const addTaskCommentSchema = z.object({
  taskId: z.string().trim().min(1, "Task ID is required."),
  content: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty.")
    .max(2000, "Comment must be 2000 characters or fewer."),
});
