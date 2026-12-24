import "server-only";
import { z } from "zod";

const externalUrlSchema = z
  .string()
  .trim()
  .url()
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch {
      return false;
    }
  });

export interface ExternalApiConfig {
  configured: boolean;
  baseUrl: string | null;
  apiKey: string | null;
  hasApiKey: boolean;
  timeoutMs: number;
  configError: string | null;
}

export interface ExternalSystemPublicStatus {
  configured: boolean;
  hasApiKey: boolean;
  timeoutMs: number;
  configError: string | null;
}

/**
 * Checks whether Google OAuth credentials are configured on the server.
 * Never exposes secret values to client components.
 */
export function isGoogleOAuthConfigured(): boolean {
  const clientId = process.env.AUTH_GOOGLE_ID?.trim();
  const clientSecret = process.env.AUTH_GOOGLE_SECRET?.trim();
  return Boolean(clientId && clientSecret);
}

/**
 * Reads and validates server-only external issue management API environment variables.
 * Never expose apiKey to client components or public API payloads.
 */
export function getExternalApiConfig(): ExternalApiConfig {
  const rawBaseUrl = process.env.EXTERNAL_API_BASE_URL?.trim() ?? "";
  const rawApiKey = process.env.EXTERNAL_API_KEY?.trim() ?? "";
  const rawTimeout = process.env.EXTERNAL_API_TIMEOUT?.trim() ?? "";

  let timeoutMs = 10000;
  if (rawTimeout.length > 0) {
    const parsedTimeout = Number.parseInt(rawTimeout, 10);
    if (Number.isFinite(parsedTimeout) && parsedTimeout >= 500 && parsedTimeout <= 60000) {
      timeoutMs = parsedTimeout;
    }
  }

  if (!rawBaseUrl) {
    return {
      configured: false,
      baseUrl: null,
      apiKey: rawApiKey || null,
      hasApiKey: Boolean(rawApiKey),
      timeoutMs,
      configError:
        "External issue system is not configured on the server yet.",
    };
  }

  const parsedUrl = externalUrlSchema.safeParse(rawBaseUrl);
  if (!parsedUrl.success) {
    return {
      configured: false,
      baseUrl: null,
      apiKey: rawApiKey || null,
      hasApiKey: Boolean(rawApiKey),
      timeoutMs,
      configError: "External issue system URL configuration is invalid.",
    };
  }

  return {
    configured: true,
    baseUrl: parsedUrl.data,
    apiKey: rawApiKey || null,
    hasApiKey: Boolean(rawApiKey),
    timeoutMs,
    configError: null,
  };
}

/**
 * Safe non-secret summary passed to Server/Client UI components.
 */
export function getExternalSystemPublicStatus(): ExternalSystemPublicStatus {
  const cfg = getExternalApiConfig();
  return {
    configured: cfg.configured,
    hasApiKey: cfg.hasApiKey,
    timeoutMs: cfg.timeoutMs,
    configError: cfg.configError,
  };
}
