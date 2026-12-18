"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import { MessageSquare, Send, Loader2, Lock } from "lucide-react";
import type { SerializedCommentNode } from "@/lib/collaboration";
import {
  createCommentAction,
  type CommentActionState,
} from "@/app/actions/comments";
import { UserAvatar } from "@/components/UserAvatar";
import {
  SearchableMultiEmployeeSelect,
  type EmployeeSelectOption,
} from "@/components/shared/SearchableEmployeeSelect";

interface ProjectCommentsSectionProps {
  projectId: string;
  currentUserRole: Role;
  projectMembers?: EmployeeSelectOption[];
  comments: SerializedCommentNode[];
}

const INITIAL_STATE: CommentActionState = {};

function formatDateTime(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(date));
}

/**
 * Chronological, immutable project comments panel.
 * Admin can compose comments and select project employees to notify.
 * Submitted comments are permanent and cannot be edited or deleted.
 */
export function ProjectCommentsSection({
  projectId,
  currentUserRole,
  projectMembers = [],
  comments,
}: ProjectCommentsSectionProps) {
  const router = useRouter();
  const isAdmin = currentUserRole === "ADMIN";
  const [content, setContent] = useState("");
  const [notifyIds, setNotifyIds] = useState<string[]>(() =>
    projectMembers.map((m) => m.id)
  );
  const [postedNotice, setPostedNotice] = useState<string | null>(null);

  const [state, formAction, isPosting] = useActionState(
    async (prev: CommentActionState, fd: FormData) => {
      const res = await createCommentAction(prev, fd);
      if (res.success) {
        setContent("");
        setPostedNotice("Project comment posted permanently.");
        router.refresh();
      }
      return res;
    },
    INITIAL_STATE
  );

  return (
    <section className="rounded-2xl border border-border bg-white p-5 shadow-xs space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquare className="h-4.5 w-4.5 text-accent" aria-hidden="true" />
          <h3 className="text-base font-bold text-foreground">
            Project Comments ({comments.length})
          </h3>
        </div>
        <span className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
          <Lock className="h-3 w-3" aria-hidden="true" />
          Permanent Record (Chronological)
        </span>
      </div>

      {/* Chronological Project Comments List */}
      {comments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-background p-6 text-center text-xs text-muted-foreground">
          No project comments yet.
          {isAdmin
            ? " Post an update below and choose which assigned employees to notify."
            : " Administrator updates for this project will appear here in chronological order."}
        </div>
      ) : (
        <ul className="space-y-3">
          {comments.map((comment) => (
            <li
              key={comment.id}
              className="rounded-xl border border-border bg-background p-3.5"
            >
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
                    <p className="text-[11px] text-muted-foreground/80">
                      {formatDateTime(comment.createdAt)}
                    </p>
                  </div>
                </div>
              </div>
              <p className="mt-2.5 whitespace-pre-wrap text-xs leading-relaxed text-foreground/85">
                {comment.content}
              </p>
            </li>
          ))}
        </ul>
      )}

      {/* Admin Compose Form with Searchable Employee Notification Selector */}
      {isAdmin && (
        <form
          action={formAction}
          onSubmit={() => setPostedNotice(null)}
          className="space-y-3 border-t border-border pt-4"
        >
          <input type="hidden" name="targetType" value="project" />
          <input type="hidden" name="targetId" value={projectId} />
          {notifyIds.map((id) => (
            <input key={id} type="hidden" name="notifyUserIds" value={id} />
          ))}

          <div>
            <label
              htmlFor="project-comment-textarea"
              className="mb-1.5 block text-xs font-semibold text-foreground/85"
            >
              Add Project Comment
            </label>
            <textarea
              id="project-comment-textarea"
              name="content"
              rows={3}
              required
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write a project update or announcement (cannot be edited or deleted once posted)..."
              className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs text-foreground placeholder:text-muted-foreground/80 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-ring/20"
            />
          </div>

          {projectMembers.length > 0 && (
            <SearchableMultiEmployeeSelect
              label="Notify Project Members"
              options={projectMembers}
              selectedIds={notifyIds}
              onChange={setNotifyIds}
              placeholder="Search and select project members to notify..."
            />
          )}

          {state.error && (
            <p className="text-xs text-destructive">{state.error}</p>
          )}
          {postedNotice && (
            <p className="text-xs font-medium text-success">{postedNotice}</p>
          )}

          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-muted-foreground">
              Once posted, project comments are permanently saved and cannot be
              edited or deleted.
            </p>
            <button
              type="submit"
              disabled={isPosting || !content.trim()}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs hover:opacity-95 disabled:opacity-60"
            >
              {isPosting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  Posting...
                </>
              ) : (
                <>
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  Post Comment
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
