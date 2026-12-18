"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { Role } from "@prisma/client";
import {
  Paperclip,
  UploadCloud,
  Download,
  Eye,
  Trash2,
  FileText,
  Image as ImageIcon,
  AlertCircle,
  X,
} from "lucide-react";
import type {
  AttachmentItem,
  CollaborationTargetType,
} from "@/lib/collaboration";
import type { StorageStatus } from "@/lib/storage";

interface AttachmentsSectionProps {
  targetType: CollaborationTargetType;
  targetId: string;
  currentUserId: string;
  currentUserRole: Role;
  attachments: AttachmentItem[];
  storageStatus: StorageStatus;
}

const PREVIEWABLE = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}

function shortTypeLabel(mimeType: string): string {
  if (mimeType === "application/pdf") return "PDF";
  if (mimeType === "image/png") return "PNG";
  if (mimeType === "image/jpeg") return "JPEG";
  if (mimeType === "image/webp") return "WEBP";
  if (mimeType.includes("word")) return "DOC";
  if (mimeType.includes("spreadsheet") || mimeType.includes("excel")) return "XLS";
  if (mimeType === "text/csv") return "CSV";
  if (mimeType === "application/zip") return "ZIP";
  return "FILE";
}

/**
 * Attachment upload (drag-and-drop + button + XHR progress), preview modal,
 * authenticated download, and authorized deletion panel.
 */
export function AttachmentsSection({
  targetType,
  targetId,
  currentUserId,
  currentUserRole,
  attachments,
  storageStatus,
}: AttachmentsSectionProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [dragActive, setDragActive] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<AttachmentItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const uploadFile = (file: File) => {
    if (!storageStatus.configured) {
      setError(storageStatus.message ?? "Storage is not configured.");
      return;
    }

    setError(null);
    setUploadProgress(0);

    const formData = new FormData();
    formData.append("targetType", targetType);
    formData.append("targetId", targetId);
    formData.append("file", file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/attachments/upload");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        setUploadProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      setUploadProgress(null);
      if (xhr.status >= 200 && xhr.status < 300) {
        if (fileInputRef.current) {
          fileInputRef.current.value = "";
        }
        router.refresh();
        return;
      }
      try {
        const parsed = JSON.parse(xhr.responseText) as { error?: string };
        setError(parsed.error ?? "Upload failed.");
      } catch {
        setError("Upload failed.");
      }
    };

    xhr.onerror = () => {
      setUploadProgress(null);
      setError("Network error while uploading file.");
    };

    xhr.send(formData);
  };

  const handleDelete = async (attachmentId: string) => {
    setError(null);
    setDeletingId(attachmentId);
    try {
      const res = await fetch(`/api/attachments/${attachmentId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setError(body.error ?? "Unable to delete attachment.");
        return;
      }
      setConfirmDeleteId(null);
      router.refresh();
    } catch {
      setError("Unable to delete attachment right now.");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section className="rounded-2xl border border-border bg-white p-5 shadow-xs">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Paperclip
            className="h-4.5 w-4.5 text-accent"
            aria-hidden="true"
          />
          <h3 className="text-base font-bold text-foreground">
            Attachments ({attachments.length})
          </h3>
        </div>
        <span className="text-[11px] font-medium text-muted-foreground">
          Max {storageStatus.maxUploadMb} MB • PDF, Images, Office, CSV, ZIP
        </span>
      </div>

      {!storageStatus.configured ? (
        <div className="rounded-xl border border-warning/45 bg-warning/15 p-4 text-xs text-foreground">
          <div className="flex items-start gap-2.5">
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0 text-warning"
              aria-hidden="true"
            />
            <div>
              <p className="font-semibold">Attachment storage not configured</p>
              <p className="mt-1 leading-relaxed text-foreground">
                {storageStatus.message}
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) uploadFile(dropped);
          }}
          className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
            dragActive
              ? "border-accent/55 bg-secondary"
              : "border-border bg-background hover:border-accent/55"
          }`}
        >
          <UploadCloud
            className="h-7 w-7 text-accent"
            aria-hidden="true"
          />
          <p className="mt-2 text-xs font-semibold text-foreground">
            Drag &amp; drop a file here, or click to upload
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            Supported: PDF, PNG, JPG, WEBP, DOC/DOCX, XLS/XLSX, CSV, safe ZIP
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,.csv,.zip"
            className="hidden"
            onChange={(e) => {
              const selected = e.target.files?.[0];
              if (selected) uploadFile(selected);
            }}
          />

          <button
            type="button"
            disabled={uploadProgress !== null}
            onClick={() => fileInputRef.current?.click()}
            className="mt-3 rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-primary/90 disabled:opacity-60"
          >
            {uploadProgress !== null ? "Uploading..." : "Select File"}
          </button>

          {uploadProgress !== null && (
            <div className="mt-3 w-full max-w-xs">
              <div className="flex justify-between text-[11px] font-semibold text-foreground">
                <span>Uploading</span>
                <span>{uploadProgress}%</span>
              </div>
              <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-accent/20">
                <div
                  className="h-full rounded-full bg-primary transition-all"
                  style={{ width: `${uploadProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-destructive/35 bg-destructive/12 p-3 text-xs text-destructive"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}

      {/* Attachments List */}
      {attachments.length === 0 ? (
        <p className="mt-4 text-center text-xs text-muted-foreground">
          No attachments uploaded yet.
        </p>
      ) : (
        <ul className="mt-4 divide-y divide-border border-t border-border">
          {attachments.map((item) => {
            const isImage = item.mimeType.startsWith("image/");
            const canPreview = PREVIEWABLE.has(item.mimeType);
            const canDelete =
              currentUserRole === "ADMIN" ||
              item.uploader.id === currentUserId;

            return (
              <li
                key={item.id}
                className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-accent">
                    {isImage ? (
                      <ImageIcon className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <FileText className="h-4 w-4" aria-hidden="true" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {item.filename}
                      </p>
                      <span className="shrink-0 rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] font-semibold text-muted-foreground">
                        {shortTypeLabel(item.mimeType)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {formatFileSize(item.fileSize)} • Uploaded by{" "}
                      {item.uploader.name ?? item.uploader.email} •{" "}
                      {formatDate(item.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {canPreview && (
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-semibold text-foreground/85 hover:border-accent/60 hover:bg-secondary hover:text-foreground"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      Preview
                    </button>
                  )}
                  <a
                    href={`/api/attachments/${item.id}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1.5 text-[11px] font-semibold text-foreground/85 hover:border-accent/60 hover:bg-secondary hover:text-foreground"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    Download
                  </a>
                  {canDelete && (
                    confirmDeleteId === item.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-border px-2 py-1 text-[11px] font-semibold text-muted-foreground"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => handleDelete(item.id)}
                          className="rounded-lg bg-destructive px-2 py-1 text-[11px] font-semibold text-white hover:bg-destructive/90 disabled:opacity-50"
                        >
                          Confirm
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        title="Delete attachment"
                        className="rounded-lg border border-border p-1.5 text-muted-foreground hover:border-destructive/35 hover:bg-destructive/12 hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    )
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {/* Safe Preview Modal */}
      {previewItem && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          <div
            className="fixed inset-0 bg-primary/60 backdrop-blur-xs"
            onClick={() => setPreviewItem(null)}
            aria-hidden="true"
          />
          <div className="relative z-10 flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
              <p className="truncate text-sm font-bold text-foreground">
                {previewItem.filename}
              </p>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                aria-label="Close preview"
                className="rounded-lg p-1.5 text-muted-foreground hover:bg-secondary"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-secondary p-4">
              {previewItem.mimeType.startsWith("image/") ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={`/api/attachments/${previewItem.id}?preview=1`}
                  alt={previewItem.filename}
                  className="mx-auto max-h-[72vh] rounded-lg object-contain shadow-sm"
                />
              ) : (
                <iframe
                  title={previewItem.filename}
                  src={`/api/attachments/${previewItem.id}?preview=1`}
                  className="h-[72vh] w-full rounded-lg border border-border bg-white"
                />
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
