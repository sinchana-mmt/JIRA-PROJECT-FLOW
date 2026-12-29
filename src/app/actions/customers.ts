"use server";

import { revalidatePath } from "next/cache";
import { CustomerStatus, Role } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import {
  generateNextBranchCode,
  generateNextCustomerCode,
  type CustomerSelectOption,
} from "@/lib/customers";
import { prisma } from "@/lib/prisma";
import {
  createCustomerBranchSchema,
  createCustomerSchema,
  updateCustomerBranchSchema,
  updateCustomerSchema,
  type BranchDraftInput,
} from "@/lib/validations/customer";

export interface CustomerFormState {
  success?: boolean;
  error?: string;
  message?: string;
  fieldErrors?: Record<string, string[]>;
  createdCustomer?: CustomerSelectOption;
}

function collectFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>
): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    let message = issue.message;
    if (key === "branches" && typeof issue.path[1] === "number") {
      const branchLabel = `Branch ${issue.path[1] + 1}`;
      if (issue.path[2] === "subBranches" && typeof issue.path[3] === "number") {
        message = `${branchLabel} · Sub-branch ${issue.path[3] + 1}: ${issue.message}`;
      } else {
        message = `${branchLabel}: ${issue.message}`;
      }
    }
    const existing = fieldErrors[key] ?? [];
    if (!existing.includes(message)) {
      fieldErrors[key] = [...existing, message];
    }
  }
  return fieldErrors;
}

function revalidateCustomerPaths(customerId?: string, branchId?: string) {
  revalidatePath("/admin", "layout");
  revalidatePath("/employee", "layout");
  revalidatePath("/admin/customers");
  revalidatePath("/admin/customers/new");
  revalidatePath("/employee/customers");
  revalidatePath("/admin/projects");
  revalidatePath("/admin/projects/new");
  revalidatePath("/admin/tasks");
  revalidatePath("/admin/tasks/new");
  revalidatePath("/admin/issues");
  revalidatePath("/employee/issues");
  revalidatePath("/admin/history");
  revalidatePath("/employee/history");
  if (customerId) {
    revalidatePath(`/admin/customers/${customerId}`);
    revalidatePath(`/admin/customers/${customerId}/edit`);
    revalidatePath(`/employee/customers/${customerId}`);
    if (branchId) {
      revalidatePath(`/admin/customers/${customerId}/branches/${branchId}`);
      revalidatePath(`/employee/customers/${customerId}/branches/${branchId}`);
    }
  }
}

async function checkDuplicateCustomer(params: {
  name: string;
  email: string;
  excludeId?: string;
}): Promise<Record<string, string[]> | null> {
  const [dupName, dupEmail] = await Promise.all([
    prisma.customer.findFirst({
      where: {
        name: { equals: params.name, mode: "insensitive" },
        ...(params.excludeId ? { id: { not: params.excludeId } } : {}),
      },
      select: { id: true, customerCode: true },
    }),
    prisma.customer.findFirst({
      where: {
        email: { equals: params.email, mode: "insensitive" },
        ...(params.excludeId ? { id: { not: params.excludeId } } : {}),
      },
      select: { id: true, customerCode: true },
    }),
  ]);

  const errors: Record<string, string[]> = {};
  if (dupName) {
    errors.name = [
      `A customer with this company name already exists (${dupName.customerCode}).`,
    ];
  }
  if (dupEmail) {
    errors.email = [
      `A customer with this email already exists (${dupEmail.customerCode}).`,
    ];
  }
  return Object.keys(errors).length > 0 ? errors : null;
}

function parseBranchesJson(raw: unknown): BranchDraftInput[] {
  if (Array.isArray(raw)) return raw as BranchDraftInput[];
  if (typeof raw === "string" && raw.trim().length > 0) {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as BranchDraftInput[]) : [];
    } catch {
      return [];
    }
  }
  return [];
}

async function createCustomerInternal(params: {
  adminId: string;
  rawInput: Record<string, unknown>;
}): Promise<CustomerFormState> {
  const parsed = createCustomerSchema.safeParse({
    ...params.rawInput,
    branches: parseBranchesJson(params.rawInput.branches),
  });
  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields and try again.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const data = parsed.data;
  const dupErrors = await checkDuplicateCustomer({
    name: data.name,
    email: data.email,
  });
  if (dupErrors) {
    return {
      error: "A duplicate customer record was detected.",
      fieldErrors: dupErrors,
    };
  }

  try {
    const created = await prisma.$transaction(async (tx) => {
      const customerCode = await generateNextCustomerCode(tx);

      const customer = await tx.customer.create({
        data: {
          customerCode,
          name: data.name,
          contactPerson: data.contactPerson,
          email: data.email,
          phone: data.phone,
          industry: data.industry,
          address: data.address,
          website: data.website,
          notes: data.notes,
          status: data.status,
          archivedAt: data.status === CustomerStatus.INACTIVE ? new Date() : null,
        },
        select: {
          id: true,
          customerCode: true,
          name: true,
          contactPerson: true,
          email: true,
          status: true,
        },
      });

      const createdBranches: CustomerSelectOption["branches"] = [];

      for (const b of data.branches) {
        const branchCode = await generateNextBranchCode(tx);
        const branchStatus = b.status ?? CustomerStatus.ACTIVE;
        const branchRow = await tx.customerBranch.create({
          data: {
            branchCode,
            customerId: customer.id,
            parentBranchId: null,
            name: b.name,
            address: b.address,
            city: b.city,
            state: b.state,
            country: b.country,
            contactPerson: b.contactPerson,
            email: b.email,
            phone: b.phone,
            status: branchStatus,
            archivedAt: branchStatus === CustomerStatus.INACTIVE ? new Date() : null,
            story: b.story,
          },
          select: {
            id: true,
            branchCode: true,
            name: true,
            parentBranchId: true,
            city: true,
            state: true,
            country: true,
            status: true,
            story: true,
          },
        });
        createdBranches.push(branchRow);

        for (const sub of b.subBranches ?? []) {
          const subCode = await generateNextBranchCode(tx);
          const subStatus = sub.status ?? CustomerStatus.ACTIVE;
          const subRow = await tx.customerBranch.create({
            data: {
              branchCode: subCode,
              customerId: customer.id,
              parentBranchId: branchRow.id,
              name: sub.name,
              address: sub.address,
              city: sub.city,
              state: sub.state,
              country: sub.country,
              contactPerson: sub.contactPerson,
              email: sub.email,
              phone: sub.phone,
              status: subStatus,
              archivedAt:
                subStatus === CustomerStatus.INACTIVE ? new Date() : null,
              story: sub.story,
            },
            select: {
              id: true,
              branchCode: true,
              name: true,
              parentBranchId: true,
              city: true,
              state: true,
              country: true,
              status: true,
              story: true,
            },
          });
          createdBranches.push(subRow);
        }
      }

      await tx.activity.create({
        data: {
          category: "Customer created",
          action: `registered customer ${customer.customerCode} (${customer.name})`,
          actorId: params.adminId,
          customerId: customer.id,
        },
      });

      return { ...customer, branches: createdBranches };
    });

    revalidateCustomerPaths(created.id);

    return {
      success: true,
      message: `Customer ${created.customerCode} (${created.name}) created successfully.`,
      createdCustomer: created,
    };
  } catch (error) {
    console.error("Create customer error:", error);
    return {
      error: "Unable to create customer right now. Please try again.",
    };
  }
}

/**
 * FormData Server Action for creating a customer from `/admin/customers` or `/admin/customers/new`.
 */
export async function createCustomerAction(
  _prevState: CustomerFormState,
  formData: FormData
): Promise<CustomerFormState> {
  const admin = await requireRole(Role.ADMIN);

  return createCustomerInternal({
    adminId: admin.id,
    rawInput: {
      name: formData.get("name"),
      contactPerson: formData.get("contactPerson") ?? "",
      email: formData.get("email"),
      phone: formData.get("phone") ?? "",
      industry: formData.get("industry") ?? "",
      address: formData.get("address") ?? "",
      website: formData.get("website") ?? "",
      notes: formData.get("notes") ?? "",
      status: formData.get("status") ?? "ACTIVE",
      branches: formData.get("branchesJson") ?? "[]",
    },
  });
}

/**
 * Typed JSON Server Action for creating a customer inline inside the Create/Edit Project form
 * without losing unsaved project form fields.
 */
export async function createInlineCustomerAction(input: {
  name: string;
  contactPerson?: string;
  email: string;
  phone?: string;
  industry?: string;
  address?: string;
  website?: string;
  notes?: string;
  status?: CustomerStatus;
  branches?: BranchDraftInput[];
}): Promise<CustomerFormState> {
  const admin = await requireRole(Role.ADMIN);

  return createCustomerInternal({
    adminId: admin.id,
    rawInput: {
      name: input.name,
      contactPerson: input.contactPerson ?? "",
      email: input.email,
      phone: input.phone ?? "",
      industry: input.industry ?? "",
      address: input.address ?? "",
      website: input.website ?? "",
      notes: input.notes ?? "",
      status: input.status ?? "ACTIVE",
      branches: input.branches ?? [],
    },
  });
}

/**
 * Updates an existing customer's details (ADMIN only).
 */
export async function updateCustomerAction(
  _prevState: CustomerFormState,
  formData: FormData
): Promise<CustomerFormState> {
  const admin = await requireRole(Role.ADMIN);

  const parsed = updateCustomerSchema.safeParse({
    customerId: formData.get("customerId"),
    name: formData.get("name"),
    contactPerson: formData.get("contactPerson") ?? "",
    email: formData.get("email"),
    phone: formData.get("phone") ?? "",
    industry: formData.get("industry") ?? "",
    address: formData.get("address") ?? "",
    website: formData.get("website") ?? "",
    notes: formData.get("notes") ?? "",
    status: formData.get("status") ?? "ACTIVE",
  });

  if (!parsed.success) {
    return {
      error: "Please fix the highlighted fields and try again.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const data = parsed.data;
  const existing = await prisma.customer.findUnique({
    where: { id: data.customerId },
    select: { id: true, customerCode: true, archivedAt: true },
  });

  if (!existing) {
    return { error: "Customer not found." };
  }

  const dupErrors = await checkDuplicateCustomer({
    name: data.name,
    email: data.email,
    excludeId: data.customerId,
  });
  if (dupErrors) {
    return {
      error: "A duplicate customer record was detected.",
      fieldErrors: dupErrors,
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.customer.update({
        where: { id: data.customerId },
        data: {
          name: data.name,
          contactPerson: data.contactPerson,
          email: data.email,
          phone: data.phone,
          industry: data.industry,
          address: data.address,
          website: data.website,
          notes: data.notes,
          status: data.status,
          archivedAt:
            data.status === CustomerStatus.INACTIVE
              ? existing.archivedAt ?? new Date()
              : null,
        },
      });

      await tx.activity.create({
        data: {
          category: "Customer updated",
          action: `updated customer ${existing.customerCode} (${data.name})`,
          actorId: admin.id,
          customerId: data.customerId,
        },
      });
    });

    revalidateCustomerPaths(data.customerId);
    return {
      success: true,
      message: `Saved changes for ${existing.customerCode} (${data.name}).`,
    };
  } catch (error) {
    console.error("Update customer error:", error);
    return {
      error: "Unable to save customer changes right now.",
    };
  }
}

/**
 * Adds a Branch or nested Sub-Branch with unique BRN-XXX ID, location, contact info,
 * status, and story under a Customer (ADMIN only).
 */
export async function createCustomerBranchAction(input: {
  customerId: string;
  parentBranchId?: string | null;
  name: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  status?: CustomerStatus;
  story?: string;
}): Promise<{ success: boolean; branchId?: string; branchCode?: string; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const parsed = createCustomerBranchSchema.safeParse({
    customerId: input.customerId,
    parentBranchId: input.parentBranchId ?? "",
    name: input.name,
    address: input.address ?? "",
    city: input.city ?? "",
    state: input.state ?? "",
    country: input.country ?? "",
    contactPerson: input.contactPerson ?? "",
    email: input.email ?? "",
    phone: input.phone ?? "",
    status: input.status ?? CustomerStatus.ACTIVE,
    story: input.story ?? "",
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid branch details.",
    };
  }

  const d = parsed.data;

  const customer = await prisma.customer.findUnique({
    where: { id: d.customerId },
    select: { id: true, name: true, customerCode: true },
  });
  if (!customer) {
    return { success: false, error: "Customer not found." };
  }

  if (d.parentBranchId) {
    const parent = await prisma.customerBranch.findFirst({
      where: { id: d.parentBranchId, customerId: d.customerId, parentBranchId: null },
      select: { id: true },
    });
    if (!parent) {
      return {
        success: false,
        error: "Parent branch not found for this customer.",
      };
    }
  }

  const created = await prisma.$transaction(async (tx) => {
    const branchCode = await generateNextBranchCode(tx);

    const branch = await tx.customerBranch.create({
      data: {
        branchCode,
        customerId: d.customerId,
        parentBranchId: d.parentBranchId,
        name: d.name,
        address: d.address,
        city: d.city,
        state: d.state,
        country: d.country,
        contactPerson: d.contactPerson,
        email: d.email,
        phone: d.phone,
        status: d.status,
        archivedAt: d.status === CustomerStatus.INACTIVE ? new Date() : null,
        story: d.story,
      },
      select: { id: true, branchCode: true },
    });

    await tx.activity.create({
      data: {
        category: d.parentBranchId ? "Sub-branch created" : "Branch created",
        action: `added ${d.parentBranchId ? "sub-branch" : "branch"} ${branch.branchCode} ("${d.name}") to ${customer.customerCode} (${customer.name})`,
        actorId: admin.id,
        customerId: customer.id,
        branchId: branch.id,
      },
    });

    return branch;
  });

  revalidateCustomerPaths(d.customerId, created.id);
  return { success: true, branchId: created.id, branchCode: created.branchCode };
}

/**
 * Updates a Branch or Sub-Branch profile, location, contact, status, and story (ADMIN only).
 */
export async function updateCustomerBranchAction(input: {
  branchId: string;
  name: string;
  address?: string;
  city?: string;
  state?: string;
  country?: string;
  contactPerson?: string;
  email?: string;
  phone?: string;
  status?: CustomerStatus;
  story?: string;
}): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const parsed = updateCustomerBranchSchema.safeParse({
    branchId: input.branchId,
    name: input.name,
    address: input.address ?? "",
    city: input.city ?? "",
    state: input.state ?? "",
    country: input.country ?? "",
    contactPerson: input.contactPerson ?? "",
    email: input.email ?? "",
    phone: input.phone ?? "",
    status: input.status ?? CustomerStatus.ACTIVE,
    story: input.story ?? "",
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid branch details.",
    };
  }

  const d = parsed.data;
  const existing = await prisma.customerBranch.findUnique({
    where: { id: d.branchId },
    select: {
      id: true,
      branchCode: true,
      customerId: true,
      parentBranchId: true,
      archivedAt: true,
    },
  });

  if (!existing) {
    return { success: false, error: "Branch not found." };
  }

  await prisma.$transaction(async (tx) => {
    await tx.customerBranch.update({
      where: { id: existing.id },
      data: {
        name: d.name,
        address: d.address,
        city: d.city,
        state: d.state,
        country: d.country,
        contactPerson: d.contactPerson,
        email: d.email,
        phone: d.phone,
        status: d.status,
        archivedAt:
          d.status === CustomerStatus.INACTIVE
            ? existing.archivedAt ?? new Date()
            : null,
        story: d.story,
      },
    });

    await tx.activity.create({
      data: {
        category: existing.parentBranchId ? "Sub-branch updated" : "Branch updated",
        action: `updated ${existing.parentBranchId ? "sub-branch" : "branch"} ${existing.branchCode} ("${d.name}")`,
        actorId: admin.id,
        customerId: existing.customerId,
        branchId: existing.id,
      },
    });
  });

  revalidateCustomerPaths(existing.customerId, existing.id);
  return { success: true };
}

/**
 * Soft-archives a Branch (`INACTIVE`) while preserving linked projects, tasks, and issues.
 */
export async function archiveCustomerBranchAction(
  branchId: string
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const existing = await prisma.customerBranch.findUnique({
    where: { id: branchId },
    select: { id: true, branchCode: true, customerId: true, name: true, status: true },
  });

  if (!existing) {
    return { success: false, error: "Branch not found." };
  }

  if (existing.status === CustomerStatus.INACTIVE) {
    return { success: true };
  }

  await prisma.$transaction(async (tx) => {
    await tx.customerBranch.update({
      where: { id: branchId },
      data: { status: CustomerStatus.INACTIVE, archivedAt: new Date() },
    });

    await tx.activity.create({
      data: {
        category: "Branch archived",
        action: `archived branch ${existing.branchCode} ("${existing.name}")`,
        actorId: admin.id,
        customerId: existing.customerId,
        branchId: existing.id,
      },
    });
  });

  revalidateCustomerPaths(existing.customerId, existing.id);
  return { success: true };
}

/**
 * Reactivates an archived Branch (`ACTIVE`).
 */
export async function reactivateCustomerBranchAction(
  branchId: string
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const existing = await prisma.customerBranch.findUnique({
    where: { id: branchId },
    select: { id: true, branchCode: true, customerId: true, name: true, status: true },
  });

  if (!existing) {
    return { success: false, error: "Branch not found." };
  }

  if (existing.status === CustomerStatus.ACTIVE) {
    return { success: true };
  }

  await prisma.$transaction(async (tx) => {
    await tx.customerBranch.update({
      where: { id: branchId },
      data: { status: CustomerStatus.ACTIVE, archivedAt: null },
    });

    await tx.activity.create({
      data: {
        category: "Branch reactivated",
        action: `reactivated branch ${existing.branchCode} ("${existing.name}")`,
        actorId: admin.id,
        customerId: existing.customerId,
        branchId: existing.id,
      },
    });
  });

  revalidateCustomerPaths(existing.customerId, existing.id);
  return { success: true };
}

/**
 * Deletes a Branch only if it has no historical projects/tasks/issues, or otherwise
 * advises archiving to preserve history (ADMIN only).
 */
export async function deleteCustomerBranchAction(
  branchId: string
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const existing = await prisma.customerBranch.findUnique({
    where: { id: branchId },
    include: {
      _count: {
        select: { projects: true, tasks: true, issues: true, subBranches: true },
      },
    },
  });

  if (!existing) {
    return { success: false, error: "Branch not found." };
  }

  if (
    existing._count.projects > 0 ||
    existing._count.tasks > 0 ||
    existing._count.issues > 0 ||
    existing._count.subBranches > 0
  ) {
    await prisma.$transaction(async (tx) => {
      await tx.customerBranch.update({
        where: { id: branchId },
        data: { status: CustomerStatus.INACTIVE, archivedAt: new Date() },
      });

      await tx.activity.create({
        data: {
          category: "Branch archived",
          action: `archived branch ${existing.branchCode} ("${existing.name}") to preserve linked records`,
          actorId: admin.id,
          customerId: existing.customerId,
          branchId: existing.id,
        },
      });
    });

    revalidateCustomerPaths(existing.customerId, existing.id);
    return { success: true };
  }

  await prisma.$transaction(async (tx) => {
    await tx.customerBranch.delete({ where: { id: branchId } });

    await tx.activity.create({
      data: {
        category: "Branch removed",
        action: `removed branch ${existing.branchCode} ("${existing.name}")`,
        actorId: admin.id,
        customerId: existing.customerId,
      },
    });
  });

  revalidateCustomerPaths(existing.customerId, existing.id);
  return { success: true };
}

/**
 * Soft-archives a customer (`INACTIVE`) while keeping all historical associated projects intact.
 */
export async function archiveCustomerAction(
  customerId: string
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const existing = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { id: true, customerCode: true, name: true, status: true },
  });

  if (!existing) {
    return { success: false, error: "Customer not found." };
  }

  if (existing.status === CustomerStatus.INACTIVE) {
    return { success: true };
  }

  await prisma.$transaction(async (tx) => {
    await tx.customer.update({
      where: { id: customerId },
      data: {
        status: CustomerStatus.INACTIVE,
        archivedAt: new Date(),
      },
    });

    await tx.activity.create({
      data: {
        category: "Customer archived",
        action: `archived customer ${existing.customerCode} (${existing.name})`,
        actorId: admin.id,
        customerId,
      },
    });
  });

  revalidateCustomerPaths(customerId);
  return { success: true };
}

/**
 * Reactivates an archived/inactive customer (`ACTIVE`).
 */
export async function reactivateCustomerAction(
  customerId: string
): Promise<{ success: boolean; error?: string }> {
  const admin = await requireRole(Role.ADMIN);

  const existing = await prisma.customer.findUnique({
    where: { id: customerId },
    select: { id: true, customerCode: true, name: true, status: true },
  });

  if (!existing) {
    return { success: false, error: "Customer not found." };
  }

  if (existing.status === CustomerStatus.ACTIVE) {
    return { success: true };
  }

  await prisma.$transaction(async (tx) => {
    await tx.customer.update({
      where: { id: customerId },
      data: {
        status: CustomerStatus.ACTIVE,
        archivedAt: null,
      },
    });

    await tx.activity.create({
      data: {
        category: "Customer reactivated",
        action: `reactivated customer ${existing.customerCode} (${existing.name})`,
        actorId: admin.id,
        customerId,
      },
    });
  });

  revalidateCustomerPaths(customerId);
  return { success: true };
}
