import NextAuth, { CredentialsSignin, type NextAuthConfig } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import Keycloak from "next-auth/providers/keycloak";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validations/auth";
import { authConfig } from "@/auth.config";

class InactiveAccountError extends CredentialsSignin {
  code = "account_inactive";
}

function buildProviders() {
  const providers: NextAuthConfig["providers"] = [
    Credentials({
      name: "Email and Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) {
          return null;
        }

        const { email, password } = parsed.data;
        const user = await prisma.user.findUnique({
          where: { email },
        });

        if (!user || !user.passwordHash) {
          return null;
        }

        const passwordMatches = await bcrypt.compare(password, user.passwordHash);
        if (!passwordMatches) {
          return null;
        }

        if (!user.isActive || user.deletedAt !== null) {
          throw new InactiveAccountError();
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          isActive: user.isActive,
        };
      },
    }),
  ];

  const googleClientId = process.env.AUTH_GOOGLE_ID?.trim();
  const googleClientSecret = process.env.AUTH_GOOGLE_SECRET?.trim();

  if (googleClientId && googleClientSecret) {
    providers.push(
      Google({
        clientId: googleClientId,
        clientSecret: googleClientSecret,
        // Safe only because signIn callback requires Google profile.email_verified === true
        // and never modifies an existing user's role.
        allowDangerousEmailAccountLinking: true,
        profile(profile) {
          return {
            id: profile.sub,
            name: profile.name ?? profile.email?.split("@")[0] ?? "Team Member",
            email: profile.email?.toLowerCase(),
            image: profile.picture,
            role: Role.EMPLOYEE,
            isActive: true,
          };
        },
      })
    );
  }

  const keycloakClientId = process.env.AUTH_KEYCLOAK_ID?.trim();
  const keycloakClientSecret = process.env.AUTH_KEYCLOAK_SECRET?.trim();
  const keycloakIssuer = process.env.AUTH_KEYCLOAK_ISSUER?.trim();

  if (keycloakClientId && keycloakClientSecret && keycloakIssuer) {
    providers.push(
      Keycloak({
        clientId: keycloakClientId,
        clientSecret: keycloakClientSecret,
        issuer: keycloakIssuer,
        allowDangerousEmailAccountLinking: true,
        profile(profile) {
          const rawRealmRoles = (
            profile as { realm_access?: { roles?: unknown } }
          )?.realm_access?.roles;
          const realmRoles = Array.isArray(rawRealmRoles)
            ? rawRealmRoles.map((r) => String(r).trim().toLowerCase())
            : [];
          const isAdmin =
            realmRoles.includes("admin") ||
            realmRoles.includes("superadmin") ||
            realmRoles.includes("projectflow-admin");

          return {
            id: profile.sub,
            name:
              profile.name ??
              profile.preferred_username ??
              profile.email?.split("@")[0] ??
              "Team Member",
            email: profile.email?.toLowerCase(),
            image: profile.picture ?? null,
            role: isAdmin ? Role.ADMIN : Role.EMPLOYEE,
            isActive: true,
          };
        },
      })
    );
  }

  return providers;
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  adapter: PrismaAdapter(prisma) as NextAuthConfig["adapter"],
  providers: buildProviders(),
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account, profile }) {
      if (account?.provider === "google" || account?.provider === "keycloak") {
        if (
          account.provider === "google" &&
          !(profile && typeof profile.email_verified === "boolean" && profile.email_verified)
        ) {
          return "/login?error=OAuthUnverifiedEmail";
        }

        if (
          account.provider === "keycloak" &&
          profile &&
          typeof profile.email_verified === "boolean" &&
          !profile.email_verified
        ) {
          return "/login?error=OAuthUnverifiedEmail";
        }

        const normalizedEmail = user.email?.trim().toLowerCase();
        if (!normalizedEmail) {
          return "/login?error=OAuthUnverifiedEmail";
        }

        const existingUser = await prisma.user.findUnique({
          where: { email: normalizedEmail },
          select: { id: true, isActive: true, deletedAt: true },
        });

        if (existingUser && (!existingUser.isActive || existingUser.deletedAt !== null)) {
          return "/login?error=AccountInactive";
        }
      }

      if (account?.provider === "credentials") {
        if (!user.isActive) {
          return "/login?error=AccountInactive";
        }
      }

      return true;
    },
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.isActive = user.isActive;
      }

      // Sync role and active status from PostgreSQL so admin changes or deactivation apply immediately
      if (typeof token.id === "string") {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id },
          select: { role: true, isActive: true, deletedAt: true, name: true, email: true, image: true },
        });

        if (dbUser && dbUser.deletedAt === null) {
          token.role = dbUser.role;
          token.isActive = dbUser.isActive;
          token.name = dbUser.name;
          token.email = dbUser.email;
          token.picture = dbUser.image;
        } else {
          token.isActive = false;
        }
      }

      return token;
    },
    session({ session, token }) {
      if (session.user) {
        if (typeof token.id === "string") {
          session.user.id = token.id;
        }
        if (token.role) {
          session.user.role = token.role as Role;
        }
        session.user.isActive = Boolean(token.isActive);
      }
      return session;
    },
  },
});
