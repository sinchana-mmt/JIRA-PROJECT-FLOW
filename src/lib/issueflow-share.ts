import "server-only";
import crypto from "node:crypto";
import { cookies } from "next/headers";
import { NotificationType, SharePermission } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  formatCustomerIssueKey,
  sharePermissionAllows,
} from "@/lib/issueflow-utils";
import { validateAttachmentFile } from "@/lib/file-validation";
import {
  buildSafeStorageKey,
  readPrivateFile,
  savePrivateFile,
} from "@/lib/storage";
import { notifyUsers } from "@/lib/notifications";

const ACCESS_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function getSigningSecret(): string {
  return (
    process.env.AUTH_SECRET?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim() ||
    "projectflow-share-fallback-secret"
  );
}

export function newShareToken(): string {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashShareToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function newAccessCode(): string {
  const bytes = crypto.randomBytes(8);
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += ACCESS_CODE_ALPHABET[bytes[i] % ACCESS_CODE_ALPHABET.length];
  }
  return code;
}

export function hashAccessCode(code: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const normalized = code.trim().toUpperCase();
  const derived = crypto.scryptSync(normalized, salt, 32).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyAccessCode(code: string, storedHash: string): boolean {
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  const normalized = code.trim().toUpperCase();
  const derived = crypto.scryptSync(normalized, salt, 32);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function accessCodeFingerprint(hash: string | null): string {
  if (!hash) return "none";
  return crypto.createHash("sha256").update(hash).digest("hex").slice(0, 12);
}

export function shareCookieName(tokenHash: string): string {
  return `pf_share_${tokenHash.slice(0, 16)}`;
}

export function signRecipientCookie(
  tokenHash: string,
  email: string,
  codeFp: string
): string {
  const payload = Buffer.from(
    JSON.stringify({ t: tokenHash.slice(0, 16), e: email, c: codeFp }),
    "utf8"
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyRecipientCookie(
  rawCookie: string | undefined,
  tokenHash: string,
  codeFp: string
): string | null {
  if (!rawCookie) return null;
  const [payload, sig] = rawCookie.split(".");
  if (!payload || !sig) return null;
  const expectedSig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(payload)
    .digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }
  try {
    const parsed = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8")
    ) as { t?: string; e?: string; c?: string };
    if (parsed.t !== tokenHash.slice(0, 16) || parsed.c !== codeFp) {
      return null;
    }
    return typeof parsed.e === "string" ? parsed.e : "";
  } catch {
    return null;
  }
}

export class ShareAccessError extends Error {
  status: number;
  code: "INVALID_LINK" | "RECIPIENT_REQUIRED" | "FORBIDDEN" | "NOT_FOUND" | "VALIDATION_ERROR";

  constructor(
    status: number,
    code: ShareAccessError["code"],
    message: string
  ) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

// Simple in-process rate limiter for public share routes
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkShareRateLimit(
  key: string,
  limit: number,
  windowMs = 10 * 60 * 1000
): boolean {
  const now = Date.now();
  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= limit) {
    return false;
  }
  existing.count += 1;
  return true;
}

export async function resolveShareLink(token: string) {
  const link = await prisma.shareLink.findUnique({
    where: { tokenHash: hashShareToken(token) },
    include: {
      customer: {
        select: {
          id: true,
          customerCode: true,
          issueKey: true,
          name: true,
          archivedAt: true,
          status: true,
        },
      },
      recipients: { select: { email: true } },
    },
  });

  if (
    !link ||
    link.revokedAt ||
    link.customer.archivedAt ||
    link.customer.status === "INACTIVE" ||
    (link.expiresAt && link.expiresAt.getTime() < Date.now())
  ) {
    throw new ShareAccessError(
      403,
      "INVALID_LINK",
      "This share link is no longer valid."
    );
  }

  return link;
}

export type ResolvedShareLink = Awaited<ReturnType<typeof resolveShareLink>>;
export type ShareGate = { needsEmail: boolean; needsCode: boolean };
export type ShareAccess = ResolvedShareLink & { verifiedEmail: string | null };

function gateOf(link: ResolvedShareLink): ShareGate {
  return {
    needsEmail: link.recipients.length > 0,
    needsCode: Boolean(link.accessCodeHash),
  };
}

export async function getShareGate(token: string): Promise<ShareGate> {
  const link = await resolveShareLink(token);
  return gateOf(link);
}

export async function assertShareAccess(token: string): Promise<ShareAccess> {
  const link = await resolveShareLink(token);
  const gate = gateOf(link);
  if (!gate.needsEmail && !gate.needsCode) {
    return { ...link, verifiedEmail: null };
  }
  const store = await cookies();
  const cookieValue = store.get(shareCookieName(link.tokenHash))?.value;
  const email = verifyRecipientCookie(
    cookieValue,
    link.tokenHash,
    accessCodeFingerprint(link.accessCodeHash)
  );
  const emailOk =
    !gate.needsEmail ||
    (email !== null &&
      link.recipients.some((recipient) => recipient.email === email));

  if (email === null || !emailOk) {
    throw new ShareAccessError(
      401,
      "RECIPIENT_REQUIRED",
      "Enter your verification details to continue."
    );
  }

  return { ...link, verifiedEmail: gate.needsEmail ? email : null };
}

export async function verifyShareVisitor(
  token: string,
  input: { email?: string; code?: string }
) {
  const link = await resolveShareLink(token);
  const gate = gateOf(link);
  const email = (input.email ?? "").trim().toLowerCase();
  const emailOk =
    !gate.needsEmail ||
    link.recipients.some((recipient) => recipient.email === email);
  const codeOk =
    !gate.needsCode ||
    (Boolean(input.code) &&
      verifyAccessCode(input.code ?? "", link.accessCodeHash ?? ""));

  if (!emailOk || !codeOk) {
    throw new ShareAccessError(
      403,
      "FORBIDDEN",
      "Those details do not match this link. Check them with whoever shared it with you."
    );
  }

  return {
    cookieName: shareCookieName(link.tokenHash),
    cookieValue: signRecipientCookie(
      link.tokenHash,
      gate.needsEmail ? email : "",
      accessCodeFingerprint(link.accessCodeHash)
    ),
  };
}

export async function loadSharePageState<T>(
  token: string,
  loader: (access: ShareAccess) => Promise<T>
): Promise<{ ok: true; data: T } | { ok: false; gate: ShareGate } | { ok: false; missing: true }> {
  try {
    const access = await assertShareAccess(token);
    const data = await loader(access);
    return { ok: true, data };
  } catch (err) {
    if (err instanceof ShareAccessError && err.code === "RECIPIENT_REQUIRED") {
      try {
        return { ok: false, gate: await getShareGate(token) };
      } catch {
        return { ok: false, missing: true };
      }
    }
    return { ok: false, missing: true };
  }
}

export async function getSharedIssueList(access: ShareAccess) {
  const issues = await prisma.customerIssue.findMany({
    where: { customerId: access.customerId, archivedAt: null },
    orderBy: [{ updatedAt: "desc" }],
    take: 150,
    select: {
      id: true,
      number: true,
      title: true,
      status: true,
      priority: true,
      reportedAt: true,
      updatedAt: true,
      branch: { select: { branchCode: true, name: true } },
    },
  });

  return {
    customer: {
      name: access.customer.name,
      issueKey: access.customer.issueKey,
      customerCode: access.customer.customerCode,
    },
    permission: access.permission,
    verifiedEmail: access.verifiedEmail,
    issues: issues.map((item) => ({
      id: item.id,
      key: formatCustomerIssueKey(
        access.customer.issueKey,
        item.number,
        access.customer.customerCode
      ),
      title: item.title,
      status: item.status,
      priority: item.priority,
      branchName: item.branch
        ? `${item.branch.branchCode} · ${item.branch.name}`
        : null,
      reportedAt: item.reportedAt.toISOString(),
      updatedAt: item.updatedAt.toISOString(),
    })),
  };
}

export async function getSharedIssueDetail(
  access: ShareAccess,
  issueId: string
) {
  const issue = await prisma.customerIssue.findFirst({
    where: {
      id: issueId,
      customerId: access.customerId,
      archivedAt: null,
    },
    include: {
      branch: { select: { branchCode: true, name: true } },
      comments: {
        where: { internal: false },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          authorName: true,
          body: true,
          shareLinkId: true,
          createdAt: true,
        },
      },
      attachments: {
        where: { shareable: true },
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          fileName: true,
          mimeType: true,
          sizeBytes: true,
          uploadedByName: true,
          createdAt: true,
        },
      },
    },
  });

  if (!issue) {
    throw new ShareAccessError(404, "NOT_FOUND", "Issue not found.");
  }

  return {
    customer: {
      name: access.customer.name,
      issueKey: access.customer.issueKey,
      customerCode: access.customer.customerCode,
    },
    permission: access.permission,
    verifiedEmail: access.verifiedEmail,
    issue: {
      id: issue.id,
      key: formatCustomerIssueKey(
        access.customer.issueKey,
        issue.number,
        access.customer.customerCode
      ),
      title: issue.title,
      description: issue.description ?? "",
      status: issue.status,
      priority: issue.priority,
      branchName: issue.branch
        ? `${issue.branch.branchCode} · ${issue.branch.name}`
        : null,
      reportedAt: issue.reportedAt.toISOString(),
      updatedAt: issue.updatedAt.toISOString(),
      comments: issue.comments.map((c) => ({
        id: c.id,
        authorName: c.shareLinkId ? c.authorName : "Support team",
        fromCustomer: Boolean(c.shareLinkId),
        body: c.body,
        createdAt: c.createdAt.toISOString(),
      })),
      attachments: issue.attachments.map((a) => ({
        id: a.id,
        fileName: a.fileName,
        mimeType: a.mimeType,
        sizeBytes: a.sizeBytes,
        uploadedByName: a.uploadedByName,
        createdAt: a.createdAt.toISOString(),
      })),
    },
  };
}

export async function postSharedComment(
  token: string,
  issueId: string,
  input: { body: string; authorName?: string }
) {
  const access = await assertShareAccess(token);
  if (!sharePermissionAllows(access.permission, SharePermission.COMMENT)) {
    throw new ShareAccessError(
      403,
      "FORBIDDEN",
      "This share link does not allow posting comments."
    );
  }

  const cleanBody = input.body.trim();
  if (!cleanBody || cleanBody.length > 5000) {
    throw new ShareAccessError(
      400,
      "VALIDATION_ERROR",
      "Comment must be between 1 and 5,000 characters."
    );
  }

  const issue = await prisma.customerIssue.findFirst({
    where: { id: issueId, customerId: access.customerId, archivedAt: null },
    select: {
      id: true,
      number: true,
      title: true,
      assigneeId: true,
      reporterId: true,
      escalatedToId: true,
    },
  });
  if (!issue) {
    throw new ShareAccessError(404, "NOT_FOUND", "Issue not found.");
  }

  const authorName =
    access.verifiedEmail ??
    (input.authorName?.trim().slice(0, 80) || "Customer");

  const comment = await prisma.$transaction(async (tx) => {
    const created = await tx.customerIssueComment.create({
      data: {
        customerIssueId: issue.id,
        authorName,
        body: cleanBody,
        internal: false,
        shareLinkId: access.id,
      },
    });

    await tx.customerIssueActivity.create({
      data: {
        customerIssueId: issue.id,
        actorName: authorName,
        action: "CUSTOMER_COMMENT_ADDED",
      },
    });

    const recipientIds = [
      issue.assigneeId,
      issue.reporterId,
      issue.escalatedToId,
    ].filter((id): id is string => Boolean(id));

    if (recipientIds.length > 0) {
      const key = formatCustomerIssueKey(
        access.customer.issueKey,
        issue.number,
        access.customer.customerCode
      );
      await notifyUsers({
        db: tx,
        recipientIds,
        title: `${key}: Customer reply`,
        message: `${authorName} replied on "${issue.title}"`,
        type: NotificationType.CUSTOMER_ISSUE_COMMENT,
        customerIssueId: issue.id,
      });
    }

    return created;
  });

  return {
    id: comment.id,
    authorName: comment.authorName,
    fromCustomer: true,
    body: comment.body,
    createdAt: comment.createdAt.toISOString(),
  };
}

export async function uploadSharedAttachment(
  token: string,
  issueId: string,
  file: File,
  uploaderName?: string
) {
  const access = await assertShareAccess(token);
  if (!sharePermissionAllows(access.permission, SharePermission.UPLOAD)) {
    throw new ShareAccessError(
      403,
      "FORBIDDEN",
      "This share link does not allow uploading attachments."
    );
  }

  const issue = await prisma.customerIssue.findFirst({
    where: { id: issueId, customerId: access.customerId, archivedAt: null },
    select: { id: true },
  });
  if (!issue) {
    throw new ShareAccessError(404, "NOT_FOUND", "Issue not found.");
  }

  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  const validation = validateAttachmentFile({
    filename: file.name,
    buffer,
  });

  if (!validation.valid) {
    throw new ShareAccessError(400, "VALIDATION_ERROR", validation.error);
  }

  const storageKey = buildSafeStorageKey(
    "issue",
    issue.id,
    validation.extension
  );
  await savePrivateFile(storageKey, buffer);

  const actorName =
    access.verifiedEmail ??
    (uploaderName?.trim().slice(0, 80) || "Customer");

  const attachment = await prisma.$transaction(async (tx) => {
    const created = await tx.customerIssueAttachment.create({
      data: {
        customerIssueId: issue.id,
        fileName: validation.sanitizedFilename,
        storageKey,
        mimeType: validation.canonicalMime,
        sizeBytes: buffer.length,
        uploadedByName: actorName,
        shareLinkId: access.id,
        shareable: true,
      },
    });

    await tx.customerIssueActivity.create({
      data: {
        customerIssueId: issue.id,
        actorName,
        action: "CUSTOMER_ATTACHMENT_UPLOADED",
        newValue: validation.sanitizedFilename,
      },
    });

    return created;
  });

  return {
    id: attachment.id,
    fileName: attachment.fileName,
    mimeType: attachment.mimeType,
    sizeBytes: attachment.sizeBytes,
    uploadedByName: attachment.uploadedByName,
    createdAt: attachment.createdAt.toISOString(),
  };
}

export async function readSharedAttachment(
  token: string,
  attachmentId: string
) {
  const access = await assertShareAccess(token);
  const row = await prisma.customerIssueAttachment.findFirst({
    where: {
      id: attachmentId,
      shareable: true,
      customerIssue: {
        customerId: access.customerId,
        archivedAt: null,
      },
    },
    select: {
      fileName: true,
      mimeType: true,
      storageKey: true,
    },
  });

  if (!row) {
    throw new ShareAccessError(404, "NOT_FOUND", "Attachment not found.");
  }

  const bytes = await readPrivateFile(row.storageKey);
  return { file: row, bytes };
}
