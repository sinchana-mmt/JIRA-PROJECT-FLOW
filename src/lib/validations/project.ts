import { z } from "zod";

export const projectStatusEnum = z.enum([
  "PLANNING",
  "ACTIVE",
  "IN_PROGRESS",
  "ON_HOLD",
  "COMPLETED",
  "ARCHIVED",
]);

function parseOptionalDateInput(raw: string | undefined): Date | null | "INVALID" {
  const value = raw?.trim();
  if (!value) return null;

  // Accept YYYY-MM-DD (from <input type="date">) or full ISO strings
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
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

const baseProjectObject = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters.")
    .max(120, "Project name must be 120 characters or fewer."),
  customerId: z
    .string()
    .trim()
    .min(1, "Please select a customer."),
  branchId: z
    .string()
    .trim()
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be 2000 characters or fewer.")
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null)),
  startDate: z.string().optional(),
  deadline: z.string().optional(),
  status: projectStatusEnum.default("PLANNING"),
  progress: z.coerce
    .number()
    .int("Progress must be a whole number.")
    .min(0, "Progress cannot be negative.")
    .max(100, "Progress cannot exceed 100%.")
    .optional()
    .default(0),
  memberIds: z
    .array(z.string().trim().min(1))
    .optional()
    .default([])
    .transform((ids) => Array.from(new Set(ids))),
});

function validateProjectDates<
  T extends { startDate?: string; deadline?: string }
>(data: T, ctx: z.RefinementCtx) {
  const start = parseOptionalDateInput(data.startDate);
  const deadline = parseOptionalDateInput(data.deadline);

  if (start === "INVALID") {
    ctx.addIssue({
      code: "custom",
      path: ["startDate"],
      message: "Start date is invalid.",
    });
  }

  if (deadline === "INVALID") {
    ctx.addIssue({
      code: "custom",
      path: ["deadline"],
      message: "Deadline date is invalid.",
    });
  }

  if (
    start &&
    start !== "INVALID" &&
    deadline &&
    deadline !== "INVALID" &&
    deadline.getTime() < start.getTime()
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["deadline"],
      message: "Deadline cannot be earlier than the start date.",
    });
  }
}

export const createProjectSchema = baseProjectObject
  .superRefine(validateProjectDates)
  .transform((data) => ({
    name: data.name,
    customerId: data.customerId,
    branchId: data.branchId,
    description: data.description,
    startDate: parseOptionalDateInput(data.startDate) as Date | null,
    deadline: parseOptionalDateInput(data.deadline) as Date | null,
    status: data.status,
    progress: data.progress,
    memberIds: data.memberIds,
  }));

export const updateProjectSchema = baseProjectObject
  .extend({
    projectId: z.string().trim().min(1, "Project ID is required."),
  })
  .superRefine(validateProjectDates)
  .transform((data) => ({
    projectId: data.projectId,
    name: data.name,
    customerId: data.customerId,
    branchId: data.branchId,
    description: data.description,
    startDate: parseOptionalDateInput(data.startDate) as Date | null,
    deadline: parseOptionalDateInput(data.deadline) as Date | null,
    status: data.status,
    progress: data.progress,
    memberIds: data.memberIds,
  }));

export const updateProjectProgressSchema = z.object({
  projectId: z.string().trim().min(1, "Project ID is required."),
  progress: z.coerce
    .number()
    .int("Progress must be a whole number between 0 and 100.")
    .min(0, "Progress must be at least 0%.")
    .max(100, "Progress cannot exceed 100%."),
});

export const updateProjectDeadlineSchema = z
  .object({
    projectId: z.string().trim().min(1, "Project ID is required."),
    deadline: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const parsed = parseOptionalDateInput(data.deadline);
    if (parsed === "INVALID") {
      ctx.addIssue({
        code: "custom",
        path: ["deadline"],
        message: "Please provide a valid deadline date.",
      });
    }
  })
  .transform((data) => ({
    projectId: data.projectId,
    deadline: parseOptionalDateInput(data.deadline) as Date | null,
  }));

export const addProjectCommentSchema = z.object({
  projectId: z.string().trim().min(1, "Project ID is required."),
  content: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty.")
    .max(2000, "Comment must be 2000 characters or fewer."),
});

export type ProjectStatusInput = z.infer<typeof projectStatusEnum>;
