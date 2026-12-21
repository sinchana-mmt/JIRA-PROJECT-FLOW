import "server-only";
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { getMaxUploadSizeMb } from "@/lib/file-validation";

export interface StorageStatus {
  configured: boolean;
  driver: "local" | "s3" | null;
  maxUploadMb: number;
  message?: string;
}

const STORAGE_KEY_PATTERN =
  /^attachments\/(project|task|followup|issue)\/[a-zA-Z0-9_-]+\/[a-f0-9-]+\.[a-z0-9]+$/;

/**
 * Resolves and validates private local storage directory configuration.
 * Explicitly refuses directories inside `public/` so uploads are never served directly.
 */
function resolveLocalBaseDir(): { ok: true; dir: string } | { ok: false; message: string } {
  const rawDir = process.env.STORAGE_LOCAL_DIR?.trim();
  if (!rawDir) {
    return {
      ok: false,
      message:
        "Attachment storage is not configured. Set STORAGE_DRIVER=local and STORAGE_LOCAL_DIR (e.g. ./storage/uploads) in .env.",
    };
  }

  const resolvedBase = path.resolve(/*turbopackIgnore: true*/ process.cwd(), rawDir);
  const publicDir = path.resolve(/*turbopackIgnore: true*/ process.cwd(), "public");

  if (
    resolvedBase === publicDir ||
    resolvedBase.startsWith(publicDir + path.sep)
  ) {
    return {
      ok: false,
      message:
        "STORAGE_LOCAL_DIR must point outside the public/ directory so files stay private.",
    };
  }

  return { ok: true, dir: resolvedBase };
}

/**
 * Reports whether attachment storage environment variables are configured safely.
 */
export function getStorageStatus(): StorageStatus {
  const maxUploadMb = getMaxUploadSizeMb();
  const driver = process.env.STORAGE_DRIVER?.trim().toLowerCase();

  if (!driver) {
    return {
      configured: false,
      driver: null,
      maxUploadMb,
      message:
        "Attachment storage is not configured. Set STORAGE_DRIVER=local and STORAGE_LOCAL_DIR=./storage/uploads in .env to enable file uploads.",
    };
  }

  if (driver === "local") {
    const base = resolveLocalBaseDir();
    if (!base.ok) {
      return {
        configured: false,
        driver: "local",
        maxUploadMb,
        message: base.message,
      };
    }
    return { configured: true, driver: "local", maxUploadMb };
  }

  if (driver === "s3") {
    const hasBucket = Boolean(process.env.STORAGE_S3_BUCKET?.trim());
    const hasKey = Boolean(process.env.STORAGE_S3_ACCESS_KEY_ID?.trim());
    const hasSecret = Boolean(process.env.STORAGE_S3_SECRET_ACCESS_KEY?.trim());

    if (!hasBucket || !hasKey || !hasSecret) {
      return {
        configured: false,
        driver: "s3",
        maxUploadMb,
        message:
          "S3 storage credentials are incomplete. Configure STORAGE_S3_BUCKET, STORAGE_S3_ACCESS_KEY_ID, and STORAGE_S3_SECRET_ACCESS_KEY, or use STORAGE_DRIVER=local with STORAGE_LOCAL_DIR.",
      };
    }

    return {
      configured: false,
      driver: "s3",
      maxUploadMb,
      message:
        "S3 client SDK is not installed in this build. Install @aws-sdk/client-s3 or set STORAGE_DRIVER=local with STORAGE_LOCAL_DIR=./storage/uploads.",
    };
  }

  return {
    configured: false,
    driver: null,
    maxUploadMb,
    message: `Unsupported STORAGE_DRIVER "${driver}". Use STORAGE_DRIVER=local with STORAGE_LOCAL_DIR.`,
  };
}

/**
 * Generates an unpredictable, path-traversal-proof storage key.
 */
export function buildSafeStorageKey(
  targetType: "project" | "task" | "followup" | "issue",
  targetId: string,
  extension: string
): string {
  const safeTargetId = targetId.replace(/[^a-zA-Z0-9_-]/g, "");
  const safeExt = extension.replace(/[^a-z0-9]/gi, "").toLowerCase();
  const uuid = crypto.randomUUID();
  return `attachments/${targetType}/${safeTargetId}/${uuid}.${safeExt}`;
}

/**
 * Safely resolves a storage key within the private storage root directory.
 */
export function resolvePrivateStoragePath(storageKey: string): string {
  if (!STORAGE_KEY_PATTERN.test(storageKey)) {
    throw new Error("Invalid storage key format.");
  }

  const base = resolveLocalBaseDir();
  if (!base.ok) {
    throw new Error(base.message);
  }

  const resolvedTarget = path.resolve(/*turbopackIgnore: true*/ base.dir, storageKey);
  if (!resolvedTarget.startsWith(base.dir + path.sep)) {
    throw new Error("Resolved storage path escaped base directory.");
  }

  return resolvedTarget;
}

export async function savePrivateFile(
  storageKey: string,
  buffer: Buffer
): Promise<void> {
  const filePath = resolvePrivateStoragePath(storageKey);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(/*turbopackIgnore: true*/ filePath, buffer, { flag: "wx" });
}

export async function readPrivateFile(storageKey: string): Promise<Buffer> {
  const filePath = resolvePrivateStoragePath(storageKey);
  return fs.readFile(/*turbopackIgnore: true*/ filePath);
}

export async function deletePrivateFile(storageKey: string): Promise<void> {
  const filePath = resolvePrivateStoragePath(storageKey);
  await fs.rm(/*turbopackIgnore: true*/ filePath, { force: true });
}

export const AVATAR_FILENAME_PATTERN = /^[a-f0-9-]{36}\.jpg$/i;

function resolveAvatarBaseDir(): string {
  const configured = resolveLocalBaseDir();
  if (configured.ok) {
    return configured.dir;
  }
  const fallback = path.resolve(
    /*turbopackIgnore: true*/ process.cwd(),
    "storage",
    "uploads"
  );
  const publicDir = path.resolve(/*turbopackIgnore: true*/ process.cwd(), "public");
  if (fallback === publicDir || fallback.startsWith(publicDir + path.sep)) {
    throw new Error("Avatar storage path must remain outside public/.");
  }
  return fallback;
}

export function buildSafeAvatarFilename(): string {
  return `${crypto.randomUUID()}.jpg`;
}

export function resolveAvatarFilePath(filename: string): string {
  if (!AVATAR_FILENAME_PATTERN.test(filename)) {
    throw new Error("Invalid avatar filename.");
  }
  const baseDir = resolveAvatarBaseDir();
  const avatarsDir = path.resolve(/*turbopackIgnore: true*/ baseDir, "avatars");
  const resolved = path.resolve(/*turbopackIgnore: true*/ avatarsDir, filename);
  if (!resolved.startsWith(avatarsDir + path.sep)) {
    throw new Error("Resolved avatar path escaped avatars directory.");
  }
  return resolved;
}

export async function saveAvatarFile(
  filename: string,
  buffer: Buffer
): Promise<void> {
  const filePath = resolveAvatarFilePath(filename);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(/*turbopackIgnore: true*/ filePath, buffer, { flag: "wx" });
}

export async function readAvatarFile(filename: string): Promise<Buffer> {
  const filePath = resolveAvatarFilePath(filename);
  return fs.readFile(/*turbopackIgnore: true*/ filePath);
}

export async function deleteAvatarFile(filename: string): Promise<void> {
  const filePath = resolveAvatarFilePath(filename);
  await fs.rm(/*turbopackIgnore: true*/ filePath, { force: true });
}
