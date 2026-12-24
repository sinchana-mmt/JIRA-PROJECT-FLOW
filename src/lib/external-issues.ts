import "server-only";
import { Role } from "@prisma/client";
import { z } from "zod";
import { getExternalApiConfig } from "@/lib/env";

export const externalIssueRequestSchema = z.object({
  action: z.enum(["launch", "check"]).default("launch"),
  idempotencyKey: z
    .string()
    .trim()
    .min(6)
    .max(120)
    .optional(),
});

export interface ExternalIssueIntegrationUser {
  id: string;
  role: Role;
  email: string;
  name: string | null;
}

export interface ExternalIssueIntegrationResult {
  ok: boolean;
  configured: boolean;
  mode: "api" | "redirect" | "unconfigured" | "error";
  httpStatus: number;
  upstreamStatus?: number;
  launchUrl?: string;
  message: string;
  summary?: Record<string, string | number | boolean | null>;
}

const recentSubmissions = new Map<
  string,
  { expiresAt: number; result: ExternalIssueIntegrationResult }
>();

function pruneExpiredCache(now: number) {
  if (recentSubmissions.size < 100) return;
  for (const [key, entry] of recentSubmissions.entries()) {
    if (entry.expiresAt <= now) {
      recentSubmissions.delete(key);
    }
  }
}

function sanitizeJsonSummary(
  payload: unknown
): Record<string, string | number | boolean | null> | undefined {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return undefined;
  }
  const out: Record<string, string | number | boolean | null> = {};
  for (const [key, val] of Object.entries(payload)) {
    const lowerKey = key.toLowerCase();
    if (
      lowerKey.includes("secret") ||
      lowerKey.includes("token") ||
      lowerKey.includes("password") ||
      lowerKey.includes("apikey") ||
      lowerKey.includes("api_key")
    ) {
      continue;
    }
    if (
      typeof val === "string" ||
      typeof val === "number" ||
      typeof val === "boolean" ||
      val === null
    ) {
      out[key] = val;
    } else if (Array.isArray(val)) {
      out[`${key}Count`] = val.length;
    }
    if (Object.keys(out).length >= 8) break;
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function safeLogIntegrationError(
  context: string,
  baseUrl: string | null,
  err: unknown
) {
  let host = "unconfigured";
  if (baseUrl) {
    try {
      host = new URL(baseUrl).host;
    } catch {
      host = "invalid-url";
    }
  }
  const msg =
    err instanceof Error ? `${err.name}: ${err.message}` : "Unknown error";
  // Strictly avoid logging API keys, headers, or credentials.
  console.error(`[ExternalIssueIntegration] ${context} host=${host} error=${msg}`);
}

/**
 * Connects from the Next.js server to the configured EXTERNAL_API_BASE_URL
 * without exposing secrets to browser clients or inventing undocumented paths.
 */
export async function invokeExternalIssueSystem(params: {
  user: ExternalIssueIntegrationUser;
  action: "launch" | "check";
  idempotencyKey?: string;
}): Promise<ExternalIssueIntegrationResult> {
  const now = Date.now();
  pruneExpiredCache(now);

  const dedupeKey = params.idempotencyKey
    ? `${params.user.id}:${params.action}:${params.idempotencyKey}`
    : null;

  if (dedupeKey) {
    const cached = recentSubmissions.get(dedupeKey);
    if (cached && cached.expiresAt > now) {
      return cached.result;
    }
  }

  const cfg = getExternalApiConfig();
  if (!cfg.configured || !cfg.baseUrl) {
    return {
      ok: false,
      configured: false,
      mode: "unconfigured",
      httpStatus: 503,
      message:
        cfg.configError ??
        "External issue system environment variables are not configured yet.",
    };
  }

  const headers: Record<string, string> = {
    Accept: "application/json, text/html;q=0.9, */*;q=0.8",
    "X-ProjectFlow-User-Id": params.user.id,
    "X-ProjectFlow-User-Role": params.user.role,
  };

  if (cfg.apiKey) {
    headers.Authorization = `Bearer ${cfg.apiKey}`;
    headers["X-API-Key"] = cfg.apiKey;
  }

  try {
    const response = await fetch(cfg.baseUrl, {
      method: "GET",
      headers,
      redirect: "manual",
      signal: AbortSignal.timeout(cfg.timeoutMs),
    });

    const contentType = (response.headers.get("content-type") ?? "").toLowerCase();

    // Handle redirect responses cleanly
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location")?.trim() || cfg.baseUrl;
      const result: ExternalIssueIntegrationResult = {
        ok: true,
        configured: true,
        mode: "redirect",
        httpStatus: 200,
        upstreamStatus: response.status,
        launchUrl: location.startsWith("http") ? location : cfg.baseUrl,
        message: "External issue system portal ready.",
      };
      if (dedupeKey) {
        recentSubmissions.set(dedupeKey, {
          expiresAt: now + 10_000,
          result,
        });
      }
      return result;
    }

    if (!response.ok) {
      safeLogIntegrationError(
        `Upstream HTTP ${response.status}`,
        cfg.baseUrl,
        new Error(`Status ${response.status}`)
      );
      return {
        ok: false,
        configured: true,
        mode: "error",
        httpStatus: response.status === 401 || response.status === 403 ? 502 : 502,
        upstreamStatus: response.status,
        message: `External issue system responded with status ${response.status}. Verify server integration credentials and permissions.`,
      };
    }

    if (contentType.includes("application/json")) {
      let jsonBody: unknown = null;
      try {
        jsonBody = await response.json();
      } catch {
        jsonBody = null;
      }

      const redirectCandidate =
        jsonBody &&
        typeof jsonBody === "object" &&
        "redirectUrl" in jsonBody &&
        typeof (jsonBody as { redirectUrl?: unknown }).redirectUrl === "string"
          ? (jsonBody as { redirectUrl: string }).redirectUrl
          : null;

      const safeRedirectUrl =
        redirectCandidate && /^https?:\/\//i.test(redirectCandidate)
          ? redirectCandidate
          : cfg.baseUrl;

      const result: ExternalIssueIntegrationResult = {
        ok: true,
        configured: true,
        mode: redirectCandidate ? "redirect" : "api",
        httpStatus: 200,
        upstreamStatus: response.status,
        launchUrl: safeRedirectUrl,
        message: "Connected to the external issue management system.",
        summary: sanitizeJsonSummary(jsonBody),
      };
      if (dedupeKey) {
        recentSubmissions.set(dedupeKey, {
          expiresAt: now + 10_000,
          result,
        });
      }
      return result;
    }

    const result: ExternalIssueIntegrationResult = {
      ok: true,
      configured: true,
      mode: "redirect",
      httpStatus: 200,
      upstreamStatus: response.status,
      launchUrl: cfg.baseUrl,
      message: "External issue system is reachable and ready to open.",
    };
    if (dedupeKey) {
      recentSubmissions.set(dedupeKey, {
        expiresAt: now + 10_000,
        result,
      });
    }
    return result;
  } catch (error) {
    safeLogIntegrationError("Request failed", cfg.baseUrl, error);
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");

    return {
      ok: false,
      configured: true,
      mode: "error",
      httpStatus: isTimeout ? 504 : 502,
      message: isTimeout
        ? `External issue system timed out after ${cfg.timeoutMs} ms.`
        : "Unable to reach the external issue system from the server. Verify network access and server configuration.",
    };
  }
}
