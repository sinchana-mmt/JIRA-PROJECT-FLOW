import type { NextAuthConfig } from "next-auth";
import type { Role } from "@prisma/client";

/**
 * Edge-safe Auth.js base configuration shared with Next.js Proxy (`src/proxy.ts`).
 * Node-only providers (Credentials + bcryptjs) and PrismaAdapter are added in `src/auth.ts`.
 */
export const authConfig = {
  trustHost: true,
  pages: {
    signIn: "/login",
    error: "/login",
  },
  session: {
    strategy: "jwt",
  },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.isActive = user.isActive;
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
        if (typeof token.isActive === "boolean") {
          session.user.isActive = token.isActive;
        }
      }
      return session;
    },
  },
} satisfies NextAuthConfig;
