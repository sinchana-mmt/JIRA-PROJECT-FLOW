import { z } from "zod";

export const todoPriorityEnum = z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]);
export const todoStatusEnum = z.enum(["PENDING", "IN_PROGRESS", "COMPLETED"]);

function parseOptionalDateInput(raw: string | undefined): Date | null | "INVALID" {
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

const baseTodoSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "To-Do title is required.")
    .max(160, "Title must be 160 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be 2000 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  notes: z
    .string()
    .trim()
    .max(1000, "Notes must be 1000 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  priority: todoPriorityEnum.default("MEDIUM"),
  status: todoStatusEnum.default("PENDING"),
  dueDate: z.string().optional(),
});

function validateDueDate(data: { dueDate?: string }, ctx: z.RefinementCtx) {
  const parsed = parseOptionalDateInput(data.dueDate);
  if (parsed === "INVALID") {
    ctx.addIssue({
      code: "custom",
      path: ["dueDate"],
      message: "Please enter a valid due date.",
    });
  }
}

export const createTodoSchema = baseTodoSchema
  .superRefine(validateDueDate)
  .transform((data) => ({
    title: data.title,
    description: data.description,
    notes: data.notes,
    priority: data.priority,
    status: data.status,
    isCompleted: data.status === "COMPLETED",
    dueDate: parseOptionalDateInput(data.dueDate) as Date | null,
  }));

export const updateTodoSchema = baseTodoSchema
  .extend({
    todoId: z.string().trim().min(1, "To-Do ID is required."),
  })
  .superRefine(validateDueDate)
  .transform((data) => ({
    todoId: data.todoId,
    title: data.title,
    description: data.description,
    notes: data.notes,
    priority: data.priority,
    status: data.status,
    isCompleted: data.status === "COMPLETED",
    dueDate: parseOptionalDateInput(data.dueDate) as Date | null,
  }));
