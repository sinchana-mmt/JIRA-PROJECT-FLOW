"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { hashInviteToken } from "@/lib/employees";
import { acceptInviteSchema } from "@/lib/validations/employee";

export interface InviteAcceptState {
  error?: string;
  fieldErrors?: Record<string, string[]>;
}

/**
 * Completes employee onboarding from a single-use invitation token by setting
 * their personal password and verifying their email.
 */
export async function acceptInviteAction(
  _prevState: InviteAcceptState,
  formData: FormData
): Promise<InviteAcceptState> {
  const parsed = acceptInviteSchema.safeParse({
    token: formData.get("token"),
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

  const { token, password } = parsed.data;
  const tokenHash = hashInviteToken(token);

  const invite = await prisma.employeeInvite.findUnique({
    where: { tokenHash },
    include: {
      user: {
        select: { id: true, isActive: true, deletedAt: true },
      },
    },
  });

  if (!invite || invite.acceptedAt || invite.expiresAt <= new Date()) {
    return {
      error:
        "This invitation link is invalid or has expired. Please request a new invite from your administrator.",
    };
  }

  if (!invite.user.isActive || invite.user.deletedAt !== null) {
    return {
      error:
        "This account is currently inactive. Please contact your administrator.",
    };
  }

  const passwordHash = await bcrypt.hash(password, 12);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: invite.userId },
      data: {
        passwordHash,
        mustChangePassword: false,
        emailVerified: new Date(),
      },
    }),
    prisma.employeeInvite.update({
      where: { id: invite.id },
      data: { acceptedAt: new Date() },
    }),
  ]);

  redirect("/login?invited=1");
}
