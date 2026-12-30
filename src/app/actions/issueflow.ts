"use server";

import { revalidatePath } from "next/cache";
import { Role } from "@prisma/client";
import { requireAuth, requireRole } from "@/lib/auth";
import {
  addCustomerIssueCommentRecord,
  assignCustomerIssueRecord,
  createCustomerIssueRecord,
  createShareLinkRecord,
  deleteCustomerIssueCommentRecord,
  deleteCustomerIssueRecord,
  escalateCustomerIssueRecord,
  revokeShareLinkRecord,
  updateCustomerIssuePrefix,
  updateCustomerIssueRecord,
} from "@/lib/issueflow";
import {
  assignCustomerIssueSchema,
  createCustomerIssueSchema,
  createShareLinkSchema,
  customerIssueCommentSchema,
  customerIssueKeySchema,
  escalateCustomerIssueSchema,
  updateCustomerIssueSchema,
} from "@/lib/validations/issueflow";

export interface IssueFlowActionResult {
  success?: boolean;
  error?: string;
  message?: string;
  issueId?: string;
  issueKey?: string;
  shareToken?: string;
  accessCode?: string | null;
}

function revalidateIssueFlowPaths(issueId?: string, customerId?: string) {
  revalidatePath("/admin", "layout");
  revalidatePath("/employee", "layout");
  revalidatePath("/admin/issueflow");
  revalidatePath("/employee/issueflow");
  revalidatePath("/admin/customers");
  revalidatePath("/employee/customers");
  if (issueId) {
    revalidatePath(`/admin/issueflow/${issueId}`);
    revalidatePath(`/employee/issueflow/${issueId}`);
  }
  if (customerId) {
    revalidatePath(`/admin/customers/${customerId}`);
    revalidatePath(`/employee/customers/${customerId}`);
  }
}

export async function createCustomerIssueAction(input: {
  customerId: string;
  branchId?: string | null;
  title: string;
  description?: string | null;
  status?: string;
  priority?: string;
  assigneeId?: string | null;
  dueDate?: string | null;
  reportedAt?: string | null;
}): Promise<IssueFlowActionResult> {
  const actor = await requireAuth();
  const parsed = createCustomerIssueSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid issue details.",
    };
  }

  try {
    const created = await createCustomerIssueRecord(actor, parsed.data);
    revalidateIssueFlowPaths(created.id, parsed.data.customerId);
    return {
      success: true,
      issueId: created.id,
      issueKey: created.key,
      message: `Issue ${created.key} created.`,
    };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Unable to create issue.",
    };
  }
}

export async function updateCustomerIssueAction(input: {
  issueId: string;
  title?: string;
  description?: string | null;
  status?: string;
  priority?: string;
  branchId?: string | null;
  dueDate?: string | null;
  reportedAt?: string | null;
  archived?: boolean;
  expectedUpdatedAt?: string;
}): Promise<IssueFlowActionResult> {
  const actor = await requireAuth();
  const parsed = updateCustomerIssueSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid issue update.",
    };
  }

  try {
    await updateCustomerIssueRecord(actor, parsed.data);
    revalidateIssueFlowPaths(parsed.data.issueId);
    return { success: true, message: "Issue updated." };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Unable to update issue.",
    };
  }
}

export async function assignCustomerIssueAction(input: {
  issueId: string;
  assigneeId?: string | null;
}): Promise<IssueFlowActionResult> {
  const actor = await requireAuth();
  const parsed = assignCustomerIssueSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid assignee." };
  }

  try {
    await assignCustomerIssueRecord(
      actor,
      parsed.data.issueId,
      parsed.data.assigneeId
    );
    revalidateIssueFlowPaths(parsed.data.issueId);
    return { success: true, message: "Assignment updated." };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Unable to assign issue.",
    };
  }
}

export async function escalateCustomerIssueAction(input: {
  issueId: string;
  toUserId: string;
  reason: string;
}): Promise<IssueFlowActionResult> {
  const actor = await requireAuth();
  const parsed = escalateCustomerIssueSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid escalation." };
  }

  try {
    await escalateCustomerIssueRecord(
      actor,
      parsed.data.issueId,
      parsed.data.toUserId,
      parsed.data.reason
    );
    revalidateIssueFlowPaths(parsed.data.issueId);
    return { success: true, message: "Issue escalated." };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Unable to escalate issue.",
    };
  }
}

export async function deleteCustomerIssueAction(
  issueId: string
): Promise<IssueFlowActionResult> {
  const admin = await requireRole(Role.ADMIN);
  try {
    await deleteCustomerIssueRecord(admin, issueId);
    revalidateIssueFlowPaths(issueId);
    return { success: true, message: "Issue permanently deleted." };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Unable to delete issue.",
    };
  }
}

export async function addCustomerIssueCommentAction(input: {
  issueId: string;
  body: string;
  internal?: boolean;
}): Promise<IssueFlowActionResult> {
  const actor = await requireAuth();
  const parsed = customerIssueCommentSchema.safeParse(input);
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid comment." };
  }

  try {
    await addCustomerIssueCommentRecord(
      actor,
      parsed.data.issueId,
      parsed.data.body,
      parsed.data.internal
    );
    revalidateIssueFlowPaths(parsed.data.issueId);
    return { success: true, message: "Comment posted." };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Unable to post comment.",
    };
  }
}

export async function deleteCustomerIssueCommentAction(
  issueId: string,
  commentId: string
): Promise<IssueFlowActionResult> {
  const actor = await requireAuth();
  try {
    await deleteCustomerIssueCommentRecord(actor, commentId);
    revalidateIssueFlowPaths(issueId);
    return { success: true, message: "Comment deleted." };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Unable to delete comment.",
    };
  }
}

export async function createShareLinkAction(input: {
  customerId: string;
  permission?: string;
  expiresAt?: string | null;
  recipients?: string[];
  requireAccessCode?: boolean;
}): Promise<IssueFlowActionResult> {
  const admin = await requireRole(Role.ADMIN);
  const parsed = createShareLinkSchema.safeParse(input);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid share link options.",
    };
  }

  try {
    const created = await createShareLinkRecord(admin, parsed.data);
    revalidateIssueFlowPaths(undefined, parsed.data.customerId);
    return {
      success: true,
      shareToken: created.token,
      accessCode: created.accessCode,
      message: "Customer share link created.",
    };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Unable to create share link.",
    };
  }
}

export async function revokeShareLinkAction(
  customerId: string,
  linkId: string
): Promise<IssueFlowActionResult> {
  const admin = await requireRole(Role.ADMIN);
  try {
    await revokeShareLinkRecord(admin, linkId);
    revalidateIssueFlowPaths(undefined, customerId);
    return { success: true, message: "Share link revoked." };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Unable to revoke share link.",
    };
  }
}

export async function updateCustomerIssuePrefixAction(
  customerId: string,
  issueKey: string
): Promise<IssueFlowActionResult> {
  const admin = await requireRole(Role.ADMIN);
  const parsed = customerIssueKeySchema.safeParse(issueKey);
  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Invalid issue prefix.",
    };
  }

  try {
    await updateCustomerIssuePrefix(admin, customerId, parsed.data);
    revalidateIssueFlowPaths(undefined, customerId);
    return { success: true, message: `IssueFlow prefix set to ${parsed.data}.` };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Unable to update prefix.",
    };
  }
}
