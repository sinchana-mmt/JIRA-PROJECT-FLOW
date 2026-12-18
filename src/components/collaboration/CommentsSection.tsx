"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import {
  MessageSquare,
  Send,
  Reply,
  Pencil,
  Trash2,
  Loader2,
  X,
} from "lucide-react";
import type {
  CollaborationTargetType,
  SerializedCommentNode,
} from "@/lib/collaboration";
import {
  createCommentAction,
  deleteCommentAction,
  editCommentAction,
  type CommentActionState,
} from "@/app/actions/comments";
import { UserAvatar } from "@/components/UserAvatar";

interface CommentsSectionProps {
  targetType: CollaborationTargetType;
  targetId: string;
  currentUserId: string;
  currentUserRole: Role;
  comments: SerializedCommentNode[];
  title?: string;
}

const INITIAL_STATE: CommentActionState = {};

function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

function CommentCard({
  comment,
  targetType,
  targetId,
  currentUserId,
  currentUserRole,
  allowReply,
}: {
  comment: SerializedCommentNode;
  targetType: CollaborationTargetType;
  targetId: string;
  currentUserId: string;
  currentUserRole: Role;
  allowReply: boolean;
}) {
  const router = useRouter();
  const [replyOpen, setReplyOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editText, setEditText] = useState(comment.content);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isMutating, startTransition] = useTransition();

  const [replyState, replyAction, isReplying] = useActionState(
    async (prev: CommentActionState, fd: FormData) => {
      const res = await createCommentAction(prev, fd);
      if (res.success) {
        setReplyOpen(false);
        router.refresh();
      }
      return res;
    },
    INITIAL_STATE
  );

  const isAuthor = comment.author.id === currentUserId;
  const canDelete = isAuthor || currentUserRole === "ADMIN";

  const handleSaveEdit = () => {
    setActionError(null);
    startTransition(async () => {
      const res = await editCommentAction(comment.id, targetType, editText);
      if (!res.success) {
        setActionError(res.error ?? "Unable to edit comment.");
        return;
      }
      setEditOpen(false);
      router.refresh();
    });
  };

  const handleDelete = () => {
    setActionError(null);
    startTransition(async () => {
      const res = await deleteCommentAction(comment.id, targetType);
      if (!res.success) {
        setActionError(res.error ?? "Unable to delete comment.");
        return;
      }
      setConfirmDelete(false);
      router.refresh();
    });
  };

  return (
    <div className="rounded-xl border border-border bg-background p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <UserAvatar
            name={comment.author.name}
            email={comment.author.email}
            image={comment.author.image}
            size="sm"
          />
          <div>
            <div className="flex items-center gap-1.5">
              <p className="text-xs font-semibold text-foreground">
                {comment.author.name ?? comment.author.email}
              </p>
              <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-semibold text-foreground">
                {comment.author.role}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground/80">
              <span>{formatDateTime(comment.createdAt)}</span>
              {comment.editedAt && (
                <span className="italic text-muted-foreground">(edited)</span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {allowReply && (
            <button
              type="button"
              onClick={() => setReplyOpen((prev) => !prev)}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-white hover:text-foreground"
            >
              <Reply className="h-3 w-3" aria-hidden="true" />
              Reply
            </button>
          )}
          {isAuthor && (
            <button
              type="button"
              onClick={() => {
                setEditText(comment.content);
                setEditOpen((prev) => !prev);
              }}
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-white hover:text-foreground"
            >
              <Pencil className="h-3 w-3" aria-hidden="true" />
              Edit
            </button>
          )}
          {canDelete && !confirmDelete && (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              title={
                !isAuthor && currentUserRole === "ADMIN"
                  ? "Moderate / delete comment"
                  : "Delete comment"
              }
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-destructive/12 hover:text-destructive"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              {!isAuthor && currentUserRole === "ADMIN" ? "Moderate" : "Delete"}
            </button>
          )}
        </div>
      </div>

      {confirmDelete && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/35 bg-destructive/12 px-3 py-2 text-xs text-destructive">
          <span>Delete this comment permanently?</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isMutating}
              onClick={() => setConfirmDelete(false)}
              className="rounded-md border border-border bg-white px-2.5 py-1 text-[11px] font-semibold text-foreground/85"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isMutating}
              onClick={handleDelete}
              className="rounded-md bg-destructive px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-destructive/90 disabled:opacity-50"
            >
              Confirm
            </button>
          </div>
        </div>
      )}

      {editOpen ? (
        <div className="mt-2.5 space-y-2">
          <textarea
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            rows={2}
            className="w-full rounded-lg border border-border bg-white px-3 py-2 text-xs text-foreground focus:border-accent focus:outline-none"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditOpen(false)}
              className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1 text-[11px] font-semibold text-muted-foreground"
            >
              <X className="h-3 w-3" aria-hidden="true" />
              Cancel
            </button>
            <button
              type="button"
              disabled={isMutating}
              onClick={handleSaveEdit}
              className="rounded-lg bg-primary px-3 py-1 text-[11px] font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
            >
              Save Edit
            </button>
          </div>
        </div>
      ) : (
        <p className="mt-2.5 text-xs leading-relaxed text-foreground/85 whitespace-pre-wrap">
          {comment.content}
        </p>
      )}

      {actionError && (
        <p className="mt-2 text-xs font-medium text-destructive">{actionError}</p>
      )}

      {replyOpen && (
        <form action={replyAction} className="mt-3 space-y-2 border-t border-border pt-3">
          <input type="hidden" name="targetType" value={targetType} />
          <input type="hidden" name="targetId" value={targetId} />
          <input type="hidden" name="parentId" value={comment.id} />
          <textarea
            name="content"
            rows={2}
            required
            placeholder="Write a reply..."
            className="w-full rounded-lg border border-border bg-white px-3 py-2 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:outline-none"
          />
          {replyState.error && (
            <p className="text-xs text-destructive">{replyState.error}</p>
          )}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReplyOpen(false)}
              className="rounded-lg border border-border bg-white px-2.5 py-1 text-[11px] font-semibold text-muted-foreground"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isReplying}
              className="inline-flex items-center gap-1 rounded-lg bg-primary px-3 py-1 text-[11px] font-semibold text-white hover:bg-primary/90 disabled:opacity-50"
            >
              {isReplying ? (
                <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-3 w-3" aria-hidden="true" />
              )}
              Reply
            </button>
          </div>
        </form>
      )}

      {comment.replies.length > 0 && (
        <div className="mt-3 space-y-2 border-l-2 border-accent/45 pl-3.5">
          {comment.replies.map((reply) => (
            <CommentCard
              key={reply.id}
              comment={reply}
              targetType={targetType}
              targetId={targetId}
              currentUserId={currentUserId}
              currentUserRole={currentUserRole}
              allowReply={false}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Unified threaded comment & moderation panel for Projects and Tasks.
 */
export function CommentsSection({
  targetType,
  targetId,
  currentUserId,
  currentUserRole,
  comments,
  title = "Comments",
}: CommentsSectionProps) {
  const router = useRouter();
  const [composerKey, setComposerKey] = useState(0);
  const [state, formAction, isPending] = useActionState(
    async (prev: CommentActionState, fd: FormData) => {
      const res = await createCommentAction(prev, fd);
      if (res.success) {
        setComposerKey((k) => k + 1);
        router.refresh();
      }
      return res;
    },
    INITIAL_STATE
  );

  const totalCount =
    comments.length +
    comments.reduce((acc, item) => acc + item.replies.length, 0);

  return (
    <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
      <div className="mb-4 flex items-center gap-2">
        <MessageSquare
          className="h-4.5 w-4.5 text-accent"
          aria-hidden="true"
        />
        <h3 className="text-base font-bold text-foreground">
          {title} ({totalCount})
        </h3>
      </div>

      <form key={composerKey} action={formAction} className="space-y-2.5">
        <input type="hidden" name="targetType" value={targetType} />
        <input type="hidden" name="targetId" value={targetId} />
        <textarea
          name="content"
          rows={2}
          required
          placeholder="Add a comment, feedback, or update..."
          className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-ring/20"
        />
        {state.error && (
          <p className="text-xs text-destructive">{state.error}</p>
        )}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-semibold text-white hover:bg-primary/90 disabled:opacity-60"
          >
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Post Comment
          </button>
        </div>
      </form>

      {comments.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed border-border bg-background p-4 text-center text-xs text-muted-foreground">
          No comments yet. Start the discussion above.
        </p>
      ) : (
        <div className="mt-5 space-y-3 border-t border-border pt-4">
          {comments.map((comment) => (
            <CommentCard
              key={comment.id}
              comment={comment}
              targetType={targetType}
              targetId={targetId}
              currentUserId={currentUserId}
              currentUserRole={currentUserRole}
              allowReply
            />
          ))}
        </div>
      )}
    </section>
  );
}
