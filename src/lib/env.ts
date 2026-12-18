import "server-only";

/**
 * Checks whether Google OAuth credentials are configured on the server.
 * Never exposes secret values to client components.
 */
export function isGoogleOAuthConfigured(): boolean {
  const clientId = process.env.AUTH_GOOGLE_ID?.trim();
  const clientSecret = process.env.AUTH_GOOGLE_SECRET?.trim();
  return Boolean(clientId && clientSecret);
}
