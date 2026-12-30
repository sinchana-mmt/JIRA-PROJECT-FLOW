"use server";

import { redirect } from "next/navigation";
import { CredentialsSignin, AuthError } from "next-auth";
import { Prisma, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import { signIn, signOut } from "@/auth";
import { prisma } from "@/lib/prisma";
import { isGoogleOAuthConfigured, isKeycloakConfigured } from "@/lib/env";
import { getRoleHomePath } from "@/lib/auth";
import { loginSchema, registerSchema } from "@/lib/validations/auth";

export interface AuthActionState {
  error?: string;
  fieldErrors?: Record<string, string[]>;
}

/**
 * Registers a new user with the EMPLOYEE role and hashes their password using bcryptjs.
 */
export async function registerAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
    }
    return {
      error: "Please fix the highlighted fields and try again.",
      fieldErrors,
    };
  }

  const { name, email, password } = parsed.data;

  try {
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existing) {
      return {
        error: "An account with this email address already exists.",
        fieldErrors: {
          email: ["This email address is already registered."],
        },
      };
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        // Public registration always assigns EMPLOYEE role; never trust client input
        role: Role.EMPLOYEE,
        isActive: true,
      },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return {
        error: "An account with this email address already exists.",
        fieldErrors: {
          email: ["This email address is already registered."],
        },
      };
    }

    console.error("Registration error:", error);
    return {
      error:
        "Unable to create your account right now. Please verify the database connection and try again.",
    };
  }

  redirect("/login?registered=1");
}

/**
 * Authenticates a user with email and password via Auth.js and redirects by role.
 */
export async function loginAction(
  _prevState: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string[]> = {};
    for (const issue of parsed.error.issues) {
      const key = String(issue.path[0] ?? "form");
      fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
    }
    return {
      error: "Please enter a valid email address and password.",
      fieldErrors,
    };
  }

  const { email, password } = parsed.data;

  try {
    await signIn("credentials", {
      email,
      password,
      redirect: false,
    });
  } catch (error) {
    if (error instanceof CredentialsSignin) {
      if (error.code === "account_inactive") {
        return {
          error:
            "Your account is currently inactive. Please contact your workspace administrator.",
        };
      }
      return { error: "Invalid email or password." };
    }

    if (error instanceof AuthError) {
      if (error.type === "CallbackRouteError" || error.type === "AccessDenied") {
        return {
          error: "Your account is not permitted to sign in. Please contact support.",
        };
      }
      return { error: "Invalid email or password." };
    }

    console.error("Login error:", error);
    return {
      error: "Unable to sign in right now. Please try again shortly.",
    };
  }

  const user = await prisma.user.findUnique({
    where: { email },
    select: { role: true, isActive: true },
  });

  if (!user || !user.isActive) {
    redirect("/login?error=AccountInactive");
  }

  redirect(getRoleHomePath(user.role));
}

/**
 * Initiates Google OAuth sign-in when configured.
 */
export async function googleSignInAction() {
  if (!isGoogleOAuthConfigured()) {
    redirect("/login?error=GoogleNotConfigured");
  }

  await signIn("google", { redirectTo: "/auth/redirect" });
}

/**
 * Initiates Keycloak OIDC sign-in when configured.
 */
export async function keycloakSignInAction() {
  if (!isKeycloakConfigured()) {
    redirect("/login?error=KeycloakNotConfigured");
  }

  await signIn("keycloak", { redirectTo: "/auth/redirect" });
}

/**
 * Signs out the active Auth.js session and redirects to /login.
 */
export async function logoutAction() {
  await signOut({ redirectTo: "/login" });
}
