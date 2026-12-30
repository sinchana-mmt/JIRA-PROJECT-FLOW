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

/**
 * Checks whether Keycloak OIDC credentials are configured on the server.
 * Never exposes secret values to client components.
 */
export function isKeycloakConfigured(): boolean {
  const clientId = process.env.AUTH_KEYCLOAK_ID?.trim();
  const clientSecret = process.env.AUTH_KEYCLOAK_SECRET?.trim();
  const issuer = process.env.AUTH_KEYCLOAK_ISSUER?.trim();
  return Boolean(clientId && clientSecret && issuer);
}
