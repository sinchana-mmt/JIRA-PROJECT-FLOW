"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Loader2,
  Trash2,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { UserAvatar } from "@/components/UserAvatar";

const MAX_AVATAR_BYTES = 10 * 1024 * 1024;

interface ProfilePictureUploadProps {
  name: string | null;
  email: string;
  initialImage?: string | null;
  inputName?: string;
  autoSaveSelf?: boolean;
  compact?: boolean;
  errorText?: string;
}

/**
 * Replaces URL-link inputs with a real JPG (< 10 MB) upload control,
 * visible profile picture, and hover-to-enlarge preview.
 */
export function ProfilePictureUpload({
  name,
  email,
  initialImage = "",
  inputName = "image",
  autoSaveSelf = false,
  compact = false,
  errorText,
}: ProfilePictureUploadProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [avatarUrl, setAvatarUrl] = useState<string>(initialImage ?? "");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  const validateClientJpg = (file: File): string | null => {
    const lowerName = file.name.toLowerCase();
    const validExt = lowerName.endsWith(".jpg") || lowerName.endsWith(".jpeg");
    const validMime =
      !file.type ||
      file.type === "image/jpeg" ||
      file.type === "image/jpg";

    if (!validExt || !validMime) {
      return "Please select a valid JPG (.jpg or .jpeg) image file.";
    }
    if (file.size === 0) {
      return "Selected file is empty.";
    }
    if (file.size >= MAX_AVATAR_BYTES) {
      return "Profile picture must be smaller than 10 MB.";
    }
    return null;
  };

  const handleFileSelected = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setUploadError(null);
    setUploadSuccess(null);

    const validationErr = validateClientJpg(file);
    if (validationErr) {
      setUploadError(validationErr);
      return;
    }

    setIsUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      if (autoSaveSelf) {
        fd.append("saveToSelf", "true");
      }

      const res = await fetch("/api/avatars/upload", {
        method: "POST",
        body: fd,
      });
      const payload = (await res.json()) as { url?: string; error?: string };

      if (!res.ok || !payload.url) {
        setUploadError(payload.error ?? "Unable to upload JPG image.");
        return;
      }

      setAvatarUrl(payload.url);
      setUploadSuccess(
        autoSaveSelf
          ? "Profile picture updated."
          : "JPG uploaded. Save the form to apply changes."
      );
      if (autoSaveSelf) {
        router.refresh();
      }
    } catch {
      setUploadError("Upload failed. Please try again.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemove = async () => {
    setUploadError(null);
    setUploadSuccess(null);

    if (autoSaveSelf) {
      setIsUploading(true);
      try {
        const res = await fetch("/api/avatars/upload", { method: "DELETE" });
        if (!res.ok) {
          setUploadError("Unable to remove profile picture.");
          return;
        }
        setAvatarUrl("");
        setUploadSuccess("Profile picture removed.");
        router.refresh();
      } catch {
        setUploadError("Unable to remove profile picture.");
      } finally {
        setIsUploading(false);
      }
      return;
    }

    setAvatarUrl("");
  };

  const activeError = uploadError ?? errorText;

  return (
    <div className={compact ? "space-y-2" : "space-y-2.5"}>
      <input type="hidden" name={inputName} value={avatarUrl} />
      <input
        ref={fileInputRef}
        type="file"
        accept=".jpg,.jpeg,image/jpeg"
        onChange={handleFileSelected}
        className="hidden"
        aria-label="Upload JPG profile picture"
      />

      <div
        className={`flex flex-wrap items-center gap-3.5 ${
          compact
            ? ""
            : "rounded-xl border border-border bg-background/60 p-3.5"
        }`}
      >
        <UserAvatar
          name={name}
          email={email}
          image={avatarUrl || null}
          size={compact ? "md" : "lg"}
        />

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground shadow-2xs transition hover:border-accent/60 hover:bg-secondary disabled:opacity-60"
            >
              {isUploading ? (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-accent"
                  aria-hidden="true"
                />
              ) : (
                <Camera
                  className="h-3.5 w-3.5 text-accent"
                  aria-hidden="true"
                />
              )}
              <span>{avatarUrl ? "Change JPG" : "Upload JPG"}</span>
            </button>

            {avatarUrl && (
              <button
                type="button"
                disabled={isUploading}
                onClick={handleRemove}
                className="inline-flex items-center gap-1 rounded-xl border border-border bg-white px-2.5 py-1.5 text-xs font-semibold text-muted-foreground transition hover:border-destructive/40 hover:text-destructive disabled:opacity-60"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Remove</span>
              </button>
            )}
          </div>

          <p className="text-[11px] text-muted-foreground">
            JPG/JPEG photo under 10 MB
            {avatarUrl ? " · Hover over picture to view full size" : ""}
          </p>
        </div>
      </div>

      {activeError && (
        <p className="inline-flex items-center gap-1.5 text-xs text-destructive">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{activeError}</span>
        </p>
      )}
      {uploadSuccess && !activeError && (
        <p className="inline-flex items-center gap-1.5 text-xs text-success">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{uploadSuccess}</span>
        </p>
      )}
    </div>
  );
}
