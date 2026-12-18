import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Role } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export interface AuthenticatedUser {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  role: Role;
  isActive: boolean;
  departmentId: string | null;
  departmentName: string | null;
}

/**
 * Returns the canonical workspace landing route for a user role.
 */
export function getRoleHomePath(role: Role): "/admin" | "/employee" {
  return role === Role.ADMIN ? "/admin" : "/employee";
}

/**
 * Reads the current Auth.js session and verifies the user still exists and is active in PostgreSQL.
 * Returns null when unauthenticated or inactive.
 */
export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  await connection();
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      role: true,
      isActive: true,
      deletedAt: true,
      departmentId: true,
      department: true,
      departmentRef: {
        select: { name: true },
      },
    },
  });

  if (!user || !user.isActive || user.deletedAt !== null) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    role: user.role,
    isActive: user.isActive,
    departmentId: user.departmentId,
    departmentName: user.departmentRef?.name ?? user.department ?? null,
  };
}

/**
 * Server-side guard requiring an active authenticated user.
 */
export async function requireAuth(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

/**
 * Server-side guard enforcing role-based access control.
 * Redirects unauthenticated users to /login and mismatched roles to their own workspace.
 */
export async function requireRole(expectedRole: Role): Promise<AuthenticatedUser> {
  const user = await requireAuth();
  if (user.role !== expectedRole) {
    redirect(getRoleHomePath(user.role));
  }
  return user;
}
