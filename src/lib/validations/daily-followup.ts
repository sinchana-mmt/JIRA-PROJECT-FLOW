import { FollowUpStatus } from "@prisma/client";
import { z } from "zod";

const optionalLongText = z
  .string()
  .trim()
  .max(4000, "Maximum 4,000 characters allowed.")
  .optional()
  .transform((val) => (val && val.length > 0 ? val : null));

export const createDailyFollowUpSchema = z.object({
  entryDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Select a valid date (YYYY-MM-DD)."),
  projectId: z.string().trim().min(1, "Please select a project."),
  taskId: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 && val !== "__new_issue__" ? val : null)),
  reportedIssue: z
    .string()
    .trim()
    .max(200, "New issue reference must be at most 200 characters.")
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  workCompleted: z
    .string()
    .trim()
    .min(5, "Please document today's completed work (at least 5 characters).")
    .max(6000, "Maximum 6,000 characters allowed."),
  workInProgress: optionalLongText,
  issuesFaced: optionalLongText,
  blockers: optionalLongText,
  followUpRequired: optionalLongText,
  tomorrowsPlan: optionalLongText,
  hoursSpent: z.coerce
    .number()
    .int()
    .min(0, "Hours cannot be negative.")
    .max(24, "Hours cannot exceed 24.")
    .default(0),
  minutesSpent: z.coerce
    .number()
    .int()
    .min(0, "Minutes cannot be negative.")
    .max(59, "Minutes must be between 0 and 59.")
    .default(0),
  additionalNotes: optionalLongText,
});

export const followUpStatusEnum = z.nativeEnum(FollowUpStatus);

export const reviewDailyFollowUpSchema = z.object({
  followUpId: z.string().trim().min(1, "Follow-up ID is required."),
  status: followUpStatusEnum,
  adminNote: optionalLongText,
});

export function validateFollowUpEntryDate(params: {
  entryDate: string;
  todayIso: string;
  allowBackdatedFollowups: boolean;
}): { valid: true; dateValue: Date } | { valid: false; error: string } {
  const { entryDate, todayIso, allowBackdatedFollowups } = params;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) {
    return { valid: false, error: "Invalid date format." };
  }

  if (entryDate > todayIso) {
    return {
      valid: false,
      error: "Future-date submissions are not allowed. Choose today or an earlier permitted date.",
    };
  }

  if (!allowBackdatedFollowups && entryDate < todayIso) {
    return {
      valid: false,
      error: "Submitting backdated follow-ups is currently disabled by administrator settings.",
    };
  }

  const parsed = new Date(`${entryDate}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    return { valid: false, error: "Invalid calendar date." };
  }

  return { valid: true, dateValue: parsed };
}

export function formatMinutesToDuration(totalMinutes: number | null | undefined): string {
  if (!totalMinutes || totalMinutes <= 0) return "Not logged";
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0 && minutes > 0) return `${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h`;
  return `${minutes}m`;
}
