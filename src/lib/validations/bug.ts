import { z } from "zod";
import { IssuePriority, IssueStatus } from "@prisma/client";

export const BUG_STATUS_VALUES = [
  "OPEN",
  "IN_PROGRESS",
  "READY_FOR_REVIEW",
  "CHANGES_REQUESTED",
  "VERIFIED",
  "CLOSED",
] as const;

export const bugStatusEnum = z.enum(BUG_STATUS_VALUES);

export const bugPriorityEnum = z.enum(["LOW", "MEDIUM", "HIGH", "CRITICAL"]);

export const BUG_STATUS_OPTIONS: Array<{ value: IssueStatus; label: string }> = [
  { value: IssueStatus.OPEN, label: "Open" },
  { value: IssueStatus.IN_PROGRESS, label: "In Progress" },
  { value: IssueStatus.READY_FOR_REVIEW, label: "Ready for Review" },
  { value: IssueStatus.CHANGES_REQUESTED, label: "Changes Requested" },
  { value: IssueStatus.VERIFIED, label: "Verified" },
  { value: IssueStatus.CLOSED, label: "Closed" },
];

export const BUG_PRIORITY_OPTIONS: Array<{
  value: IssuePriority;
  label: string;
}> = [
  { value: IssuePriority.LOW, label: "Low" },
  { value: IssuePriority.MEDIUM, label: "Medium" },
  { value: IssuePriority.HIGH, label: "High" },
  { value: IssuePriority.CRITICAL, label: "Critical" },
];

export const createBugSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Bug title must be at least 3 characters.")
    .max(200, "Bug title must be 200 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(5, "Please describe the bug clearly (at least 5 characters).")
    .max(4000, "Description must be 4000 characters or fewer."),
  customerId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  branchId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  projectId: z.string().trim().min(1, "Please select a related project."),
  taskId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  assignedToId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  priority: bugPriorityEnum.default("MEDIUM"),
  status: z
    .enum(["OPEN", "IN_PROGRESS"])
    .default("OPEN"),
  progress: z.coerce
    .number()
    .int("Progress must be a whole number.")
    .min(0, "Progress must be between 0% and 100%.")
    .max(100, "Progress must be between 0% and 100%.")
    .default(0),
  reproductionSteps: z
    .string()
    .trim()
    .max(4000, "Reproduction steps must be 4000 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  expectedResult: z
    .string()
    .trim()
    .max(2000, "Expected result must be 2000 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  actualResult: z
    .string()
    .trim()
    .max(2000, "Actual result must be 2000 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const updateBugSchema = z.object({
  bugId: z.string().trim().min(1, "Bug ID is required."),
  title: z
    .string()
    .trim()
    .min(3, "Bug title must be at least 3 characters.")
    .max(200, "Bug title must be 200 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(5, "Please describe the bug clearly.")
    .max(4000, "Description must be 4000 characters or fewer."),
  taskId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  assignedToId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  priority: bugPriorityEnum,
  progress: z.coerce
    .number()
    .int("Progress must be a whole number.")
    .min(0, "Progress must be between 0% and 100%.")
    .max(100, "Progress must be between 0% and 100%."),
  reproductionSteps: z
    .string()
    .trim()
    .max(4000, "Reproduction steps must be 4000 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  expectedResult: z
    .string()
    .trim()
    .max(2000, "Expected result must be 2000 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  actualResult: z
    .string()
    .trim()
    .max(2000, "Actual result must be 2000 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const submitBugReviewSchema = z.object({
  bugId: z.string().trim().min(1, "Bug ID is required."),
  reviewerId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  submissionNote: z
    .string()
    .trim()
    .max(1500, "Submission note must be 1500 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const reviewBugDecisionSchema = z.object({
  bugId: z.string().trim().min(1, "Bug ID is required."),
  decision: z.enum(["approve", "request_changes"]),
  reviewComment: z
    .string()
    .trim()
    .max(2000, "Review comment must be 2000 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  adminOverrideSelfApprove: z.boolean().default(false),
});

export const addBugCommentSchema = z.object({
  bugId: z.string().trim().min(1, "Bug ID is required."),
  content: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty.")
    .max(2000, "Comment must be 2000 characters or fewer."),
});
