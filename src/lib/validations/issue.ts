import { z } from "zod";
import type { IssuePriority, IssueStatus, IssueType } from "@prisma/client";

export const issueTypeEnum = z.enum([
  "BLOCKER",
  "TECHNICAL_ISSUE",
  "TASK_DELAY",
  "REQUIREMENT_CLARIFICATION",
  "FOLLOW_UP",
  "OTHER",
]);

export const issuePriorityEnum = z.enum([
  "LOW",
  "MEDIUM",
  "HIGH",
  "CRITICAL",
]);

export const issueStatusEnum = z.enum([
  "OPEN",
  "ASSIGNED",
  "IN_PROGRESS",
  "WAITING_FOR_EMPLOYEE",
  "RESOLVED",
  "CLOSED",
]);

export const ISSUE_TYPE_OPTIONS: Array<{ value: IssueType; label: string }> = [
  { value: "BLOCKER", label: "Project Blocker" },
  { value: "TECHNICAL_ISSUE", label: "Technical Issue" },
  { value: "TASK_DELAY", label: "Task Delay" },
  { value: "REQUIREMENT_CLARIFICATION", label: "Requirement Clarification" },
  { value: "FOLLOW_UP", label: "Follow-up Request" },
  { value: "OTHER", label: "Other Work Issue" },
];

export const ISSUE_PRIORITY_OPTIONS: Array<{
  value: IssuePriority;
  label: string;
}> = [
  { value: "LOW", label: "Low" },
  { value: "MEDIUM", label: "Medium" },
  { value: "HIGH", label: "High" },
  { value: "CRITICAL", label: "Critical" },
];

export const ISSUE_STATUS_OPTIONS: Array<{
  value: IssueStatus;
  label: string;
}> = [
  { value: "OPEN", label: "Open" },
  { value: "ASSIGNED", label: "Assigned" },
  { value: "IN_PROGRESS", label: "In Progress" },
  { value: "WAITING_FOR_EMPLOYEE", label: "Waiting for Employee" },
  { value: "RESOLVED", label: "Resolved" },
  { value: "CLOSED", label: "Closed" },
];

export const createIssueSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Ticket title must be at least 3 characters.")
    .max(160, "Ticket title must be 160 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(5, "Please describe the ticket or issue (at least 5 characters).")
    .max(4000, "Description must be 4000 characters or fewer."),
  customerId: z
    .string()
    .trim()
    .min(1, "Please select the customer associated with this ticket."),
  branchId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  departmentId: z
    .string()
    .trim()
    .min(1, "Please select the target department."),
  issueType: issueTypeEnum.default("FOLLOW_UP"),
  priority: issuePriorityEnum.default("MEDIUM"),
  projectId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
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
  notes: z
    .string()
    .trim()
    .max(2000, "Notes must be 2000 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const updateIssueNotificationRulesSchema = z.object({
  ticketNotifyAdmins: z.boolean(),
  ticketNotifyDepartment: z.boolean(),
  ticketNotifyProjectMembers: z.boolean(),
  bugNotifyAdmins: z.boolean(),
  bugNotifyProjectMembers: z.boolean(),
  bugNotifyDepartment: z.boolean(),
});

export const updateEmployeeIssueSchema = z.object({
  issueId: z.string().trim().min(1, "Ticket ID is required."),
  title: z
    .string()
    .trim()
    .min(3, "Ticket title must be at least 3 characters.")
    .max(160, "Ticket title must be 160 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(5, "Description must be at least 5 characters.")
    .max(4000, "Description must be 4000 characters or fewer."),
  notes: z
    .string()
    .trim()
    .max(2000, "Notes must be 2000 characters or fewer.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const addIssueNoteSchema = z.object({
  issueId: z.string().trim().min(1, "Ticket ID is required."),
  content: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty.")
    .max(2000, "Comment must be 2000 characters or fewer."),
});

export const updateResolutionSchema = z.object({
  issueId: z.string().trim().min(1, "Ticket ID is required."),
  resolutionDetails: z
    .string()
    .trim()
    .min(3, "Please provide resolution details (at least 3 characters).")
    .max(3000, "Resolution details must be 3000 characters or fewer."),
});
