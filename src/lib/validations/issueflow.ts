import { z } from "zod";

export const customerIssueStatusEnum = z.enum([
  "OPEN",
  "PENDING",
  "IN_PROGRESS",
  "CLOSED",
]);

export const customerIssuePriorityEnum = z.enum(["P1", "P2", "P3", "P4"]);

export const sharePermissionEnum = z.enum(["READ", "COMMENT", "UPLOAD"]);

export const customerIssueKeySchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{2,10}$/, "Issue prefix must be 2–10 letters or numbers (e.g. ACME).");

const optionalIdField = z
  .string()
  .trim()
  .nullish()
  .transform((v) => (v && v.length > 0 ? v : null));

const optionalDateField = z
  .string()
  .trim()
  .nullish()
  .transform((v) => {
    if (!v || v.length === 0) return null;
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? null : d;
  });

export const createCustomerIssueSchema = z.object({
  customerId: z.string().trim().min(1, "Please select a customer company."),
  branchId: optionalIdField,
  title: z
    .string()
    .trim()
    .min(3, "Issue title must be at least 3 characters.")
    .max(200, "Issue title must be 200 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(8000, "Description must be 8,000 characters or fewer.")
    .nullish()
    .transform((v) => (v && v.length > 0 ? v : null)),
  status: customerIssueStatusEnum.default("OPEN"),
  priority: customerIssuePriorityEnum.default("P3"),
  assigneeId: optionalIdField,
  dueDate: optionalDateField,
  reportedAt: optionalDateField,
});

export const updateCustomerIssueSchema = z.object({
  issueId: z.string().trim().min(1, "Issue ID is required."),
  title: z
    .string()
    .trim()
    .min(3, "Issue title must be at least 3 characters.")
    .max(200, "Issue title must be 200 characters or fewer.")
    .optional(),
  description: z
    .string()
    .trim()
    .max(8000, "Description must be 8,000 characters or fewer.")
    .nullish(),
  status: customerIssueStatusEnum.optional(),
  priority: customerIssuePriorityEnum.optional(),
  branchId: optionalIdField,
  dueDate: optionalDateField,
  reportedAt: optionalDateField,
  archived: z.boolean().optional(),
  expectedUpdatedAt: z.string().trim().optional(),
});

export const assignCustomerIssueSchema = z.object({
  issueId: z.string().trim().min(1, "Issue ID is required."),
  assigneeId: optionalIdField,
});

export const escalateCustomerIssueSchema = z.object({
  issueId: z.string().trim().min(1, "Issue ID is required."),
  toUserId: z.string().trim().min(1, "Select an employee to escalate to."),
  reason: z
    .string()
    .trim()
    .min(3, "Provide an escalation reason (at least 3 characters).")
    .max(1000, "Reason must be 1,000 characters or fewer."),
});

export const customerIssueCommentSchema = z.object({
  issueId: z.string().trim().min(1, "Issue ID is required."),
  body: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty.")
    .max(5000, "Comment must be 5,000 characters or fewer."),
  internal: z.boolean().default(true),
});

export const createShareLinkSchema = z.object({
  customerId: z.string().trim().min(1, "Customer ID is required."),
  permission: sharePermissionEnum.default("READ"),
  expiresAt: optionalDateField,
  recipients: z
    .array(
      z
        .string()
        .trim()
        .toLowerCase()
        .email("Each recipient must be a valid email address.")
    )
    .optional()
    .default([]),
  requireAccessCode: z.boolean().optional().default(false),
});

export const verifyShareVisitorSchema = z.object({
  email: z.string().trim().toLowerCase().optional(),
  code: z.string().trim().optional(),
});
