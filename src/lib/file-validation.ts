import path from "node:path";

export const ALLOWED_EXTENSION_MIME_MAP: Record<string, string> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  csv: "text/csv",
  zip: "application/zip",
};

const BLOCKED_EXTENSIONS = new Set([
  "exe",
  "bat",
  "cmd",
  "sh",
  "bash",
  "ps1",
  "msi",
  "dll",
  "so",
  "dylib",
  "com",
  "pif",
  "scr",
  "hta",
  "vbs",
  "vbe",
  "js",
  "mjs",
  "cjs",
  "jar",
  "php",
  "py",
  "rb",
  "pl",
  "html",
  "htm",
  "svg",
  "xml",
  "lnk",
]);

const PREVIEWABLE_MIMES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
]);

export function getMaxUploadSizeMb(): number {
  const raw = Number.parseInt(process.env.MAX_UPLOAD_SIZE_MB ?? "10", 10);
  if (!Number.isFinite(raw) || raw < 1) return 10;
  return Math.min(raw, 50);
}

export function getMaxUploadSizeBytes(): number {
  return getMaxUploadSizeMb() * 1024 * 1024;
}

export function isPreviewableMime(mimeType: string): boolean {
  return PREVIEWABLE_MIMES.has(mimeType);
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/**
 * Strips directories, null bytes, and unsafe control characters from an uploaded filename.
 */
export function sanitizeFilename(rawName: string): string {
  const normalized = rawName.replace(/\\/g, "/");
  const base = path.posix.basename(normalized).replace(/\0/g, "");
  const cleaned = base
    .replace(/[\x00-\x1f\x7f<>:"/\\|?*]/g, "_")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned || cleaned === "." || cleaned === "..") {
    return "attachment";
  }
  return cleaned.slice(0, 120);
}

function startsWithBytes(buffer: Buffer, signature: number[]): boolean {
  if (buffer.length < signature.length) return false;
  for (let i = 0; i < signature.length; i++) {
    if (buffer[i] !== signature[i]) return false;
  }
  return true;
}

function isZipSignature(buffer: Buffer): boolean {
  return (
    startsWithBytes(buffer, [0x50, 0x4b, 0x03, 0x04]) ||
    startsWithBytes(buffer, [0x50, 0x4b, 0x05, 0x06]) ||
    startsWithBytes(buffer, [0x50, 0x4b, 0x07, 0x08])
  );
}

/**
 * Parses ZIP Central Directory / Local File Headers to extract entry names
 * without decompressing or writing files to disk.
 */
function inspectZipEntries(buffer: Buffer): {
  valid: boolean;
  entryNames: string[];
  encrypted: boolean;
} {
  if (!isZipSignature(buffer)) {
    return { valid: false, entryNames: [], encrypted: false };
  }

  const entryNames: string[] = [];
  let encrypted = false;

  // Scan Local File Headers (PK\x03\x04) and Central Directory Headers (PK\x01\x02)
  let offset = 0;
  while (offset + 30 <= buffer.length) {
    const sig = buffer.readUInt32LE(offset);
    if (sig === 0x04034b50) {
      const flags = buffer.readUInt16LE(offset + 6);
      if ((flags & 0x0001) !== 0) {
        encrypted = true;
      }
      const compressedSize = buffer.readUInt32LE(offset + 18);
      const nameLen = buffer.readUInt16LE(offset + 26);
      const extraLen = buffer.readUInt16LE(offset + 28);
      const nameStart = offset + 30;
      const nameEnd = nameStart + nameLen;
      if (nameEnd > buffer.length) {
        return { valid: false, entryNames: [], encrypted };
      }
      entryNames.push(buffer.subarray(nameStart, nameEnd).toString("utf8"));
      offset = nameEnd + extraLen + compressedSize;
      // Fallback if data descriptor (bit 3) leaves compressedSize 0
      if (compressedSize === 0 && (flags & 0x0008) !== 0) {
        break;
      }
    } else {
      break;
    }
  }

  // Also scan Central Directory (PK\x01\x02) so streamed ZIP entries are always inspected
  for (let i = 0; i + 46 <= buffer.length; i++) {
    if (
      buffer[i] === 0x50 &&
      buffer[i + 1] === 0x4b &&
      buffer[i + 2] === 0x01 &&
      buffer[i + 3] === 0x02
    ) {
      const flags = buffer.readUInt16LE(i + 8);
      if ((flags & 0x0001) !== 0) {
        encrypted = true;
      }
      const nameLen = buffer.readUInt16LE(i + 28);
      const nameStart = i + 46;
      const nameEnd = nameStart + nameLen;
      if (nameEnd <= buffer.length) {
        const entry = buffer.subarray(nameStart, nameEnd).toString("utf8");
        if (!entryNames.includes(entry)) {
          entryNames.push(entry);
        }
      }
    }
  }

  return { valid: true, entryNames, encrypted };
}

function validateSafeZipContents(buffer: Buffer): { valid: boolean; reason?: string } {
  const inspected = inspectZipEntries(buffer);
  if (!inspected.valid) {
    return { valid: false, reason: "File is not a valid ZIP archive." };
  }
  if (inspected.encrypted) {
    return {
      valid: false,
      reason: "Encrypted ZIP archives are not permitted because their contents cannot be verified.",
    };
  }

  for (const rawEntry of inspected.entryNames) {
    const normalized = rawEntry.replace(/\\/g, "/");
    if (
      normalized.startsWith("/") ||
      normalized.includes("../") ||
      normalized === ".." ||
      /^[a-zA-Z]:/.test(normalized)
    ) {
      return {
        valid: false,
        reason: "ZIP archive contains unsafe directory traversal paths.",
      };
    }

    if (normalized.endsWith("/")) continue;
    const ext = path.posix.extname(normalized).replace(".", "").toLowerCase();
    if (ext && BLOCKED_EXTENSIONS.has(ext)) {
      return {
        valid: false,
        reason: `ZIP archive contains a blocked executable or script file (.${ext}).`,
      };
    }
  }

  return { valid: true };
}

function looksLikeSafeCsvText(buffer: Buffer): boolean {
  if (buffer.length === 0) return false;
  // Reject common binary / executable / HTML signatures
  if (
    startsWithBytes(buffer, [0x4d, 0x5a]) || // MZ (PE executable)
    startsWithBytes(buffer, [0x7f, 0x45, 0x4c, 0x46]) || // ELF
    isZipSignature(buffer) ||
    startsWithBytes(buffer, [0x25, 0x50, 0x44, 0x46]) || // PDF
    startsWithBytes(buffer, [0x89, 0x50, 0x4e, 0x47]) // PNG
  ) {
    return false;
  }

  // Reject NUL bytes or excessive non-printable control characters
  for (let i = 0; i < Math.min(buffer.length, 65536); i++) {
    const byte = buffer[i];
    if (byte === 0x00) return false;
    if (byte < 0x09 || (byte > 0x0d && byte < 0x20)) {
      return false;
    }
  }

  const head = buffer.subarray(0, 512).toString("utf8").trimStart().toLowerCase();
  if (
    head.startsWith("#!") ||
    head.startsWith("<script") ||
    head.startsWith("<!doctype html") ||
    head.startsWith("<html")
  ) {
    return false;
  }

  return true;
}

export type FileValidationResult =
  | {
      valid: true;
      sanitizedFilename: string;
      extension: string;
      canonicalMime: string;
    }
  | {
      valid: false;
      error: string;
    };

/**
 * Validates file size, extension allowlist, and actual binary magic bytes / container structure.
 */
export function validateAttachmentFile(params: {
  filename: string;
  buffer: Buffer;
  maxBytes?: number;
}): FileValidationResult {
  const maxBytes = params.maxBytes ?? getMaxUploadSizeBytes();
  const sanitizedFilename = sanitizeFilename(params.filename);

  if (params.buffer.length === 0) {
    return { valid: false, error: "Uploaded file is empty." };
  }

  if (params.buffer.length > maxBytes) {
    return {
      valid: false,
      error: `File exceeds maximum allowed size of ${Math.round(
        maxBytes / (1024 * 1024)
      )} MB.`,
    };
  }

  const ext = path.posix
    .extname(sanitizedFilename)
    .replace(".", "")
    .toLowerCase();

  if (!ext || BLOCKED_EXTENSIONS.has(ext) || !ALLOWED_EXTENSION_MIME_MAP[ext]) {
    return {
      valid: false,
      error:
        "Unsupported or blocked file type. Allowed types: PDF, PNG, JPG, JPEG, WEBP, DOC, DOCX, XLS, XLSX, CSV, ZIP.",
    };
  }

  const buf = params.buffer;

  switch (ext) {
    case "pdf":
      if (!startsWithBytes(buf, [0x25, 0x50, 0x44, 0x46, 0x2d])) {
        return { valid: false, error: "File signature does not match a valid PDF." };
      }
      break;

    case "png":
      if (
        !startsWithBytes(buf, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
      ) {
        return { valid: false, error: "File signature does not match a valid PNG." };
      }
      break;

    case "jpg":
    case "jpeg":
      if (!startsWithBytes(buf, [0xff, 0xd8, 0xff])) {
        return { valid: false, error: "File signature does not match a valid JPEG." };
      }
      break;

    case "webp":
      if (
        buf.length < 12 ||
        buf.subarray(0, 4).toString("ascii") !== "RIFF" ||
        buf.subarray(8, 12).toString("ascii") !== "WEBP"
      ) {
        return { valid: false, error: "File signature does not match a valid WEBP." };
      }
      break;

    case "doc":
    case "xls":
      if (
        !startsWithBytes(buf, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])
      ) {
        return {
          valid: false,
          error: `File signature does not match a valid .${ext} Office document.`,
        };
      }
      break;

    case "docx": {
      const zip = inspectZipEntries(buf);
      const hasWordParts =
        zip.entryNames.some((n) => n === "[Content_Types].xml") ||
        zip.entryNames.some((n) => n.startsWith("word/"));
      if (!zip.valid || !hasWordParts) {
        return {
          valid: false,
          error: "File contents do not match a valid DOCX document.",
        };
      }
      break;
    }

    case "xlsx": {
      const zip = inspectZipEntries(buf);
      const hasSheetParts =
        zip.entryNames.some((n) => n === "[Content_Types].xml") ||
        zip.entryNames.some((n) => n.startsWith("xl/"));
      if (!zip.valid || !hasSheetParts) {
        return {
          valid: false,
          error: "File contents do not match a valid XLSX spreadsheet.",
        };
      }
      break;
    }

    case "csv":
      if (!looksLikeSafeCsvText(buf)) {
        return {
          valid: false,
          error: "File contents do not match safe plain-text CSV data.",
        };
      }
      break;

    case "zip": {
      const zipCheck = validateSafeZipContents(buf);
      if (!zipCheck.valid) {
        return { valid: false, error: zipCheck.reason ?? "Invalid ZIP file." };
      }
      break;
    }
  }

  return {
    valid: true,
    sanitizedFilename,
    extension: ext,
    canonicalMime: ALLOWED_EXTENSION_MIME_MAP[ext],
  };
}

export const MAX_AVATAR_BYTES = 10 * 1024 * 1024;

/**
 * Validates profile picture uploads strictly as JPG/JPEG images smaller than 10 MB.
 */
export function validateJpgProfilePicture(params: {
  filename: string;
  mimeType?: string;
  buffer: Buffer;
}): { valid: true } | { valid: false; error: string } {
  if (params.buffer.length === 0) {
    return { valid: false, error: "Uploaded JPG image is empty." };
  }

  if (params.buffer.length >= MAX_AVATAR_BYTES) {
    return {
      valid: false,
      error: "Profile picture must be smaller than 10 MB.",
    };
  }

  const sanitized = sanitizeFilename(params.filename);
  const ext = path.posix.extname(sanitized).replace(".", "").toLowerCase();
  if (ext !== "jpg" && ext !== "jpeg") {
    return {
      valid: false,
      error: "Only JPG/JPEG files are allowed for profile pictures.",
    };
  }

  const normalizedMime = params.mimeType?.trim().toLowerCase();
  if (
    normalizedMime &&
    normalizedMime !== "image/jpeg" &&
    normalizedMime !== "image/jpg"
  ) {
    return {
      valid: false,
      error: "Only JPG/JPEG image files are allowed for profile pictures.",
    };
  }

  if (!startsWithBytes(params.buffer, [0xff, 0xd8, 0xff])) {
    return {
      valid: false,
      error: "Uploaded file is not a valid JPG image.",
    };
  }

  return { valid: true };
}
