import { z } from "zod";

export const commentTargetTypeEnum = z.enum(["project", "task"]);

export const createCommentSchema = z.object({
  targetType: commentTargetTypeEnum,
  targetId: z.string().trim().min(1, "Target ID is required."),
  parentId: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  content: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty.")
    .max(2000, "Comment must be 2000 characters or fewer."),
  notifyUserIds: z
    .array(z.string().trim().min(1))
    .optional()
    .default([])
    .transform((ids) => Array.from(new Set(ids))),
});

export const editCommentSchema = z.object({
  targetType: commentTargetTypeEnum,
  commentId: z.string().trim().min(1, "Comment ID is required."),
  content: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty.")
    .max(2000, "Comment must be 2000 characters or fewer."),
  notifyUserIds: z
    .array(z.string().trim().min(1))
    .optional()
    .default([])
    .transform((ids) => Array.from(new Set(ids))),
});

export const deleteCommentSchema = z.object({
  targetType: commentTargetTypeEnum,
  commentId: z.string().trim().min(1, "Comment ID is required."),
});
