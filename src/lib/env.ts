import "server-only";

const DEFAULT_ISSUEFLOW_URL = "http://192.168.86.30:3001";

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
 * Returns the IssueFlow base URL for routing users directly to IssueFlow,
 * where they authenticate with their own IssueFlow credentials.
 */
export function getIssueFlowUrl(): string {
  const raw = process.env.ISSUEFLOW_URL?.trim();
  if (!raw) {
    return DEFAULT_ISSUEFLOW_URL;
  }
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString().replace(/\/$/, "");
    }
  } catch {
    // Fall back to default URL when ISSUEFLOW_URL is invalid.
  }
  return DEFAULT_ISSUEFLOW_URL;
}
