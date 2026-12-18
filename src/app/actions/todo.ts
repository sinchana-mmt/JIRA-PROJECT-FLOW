"use server";

import { revalidatePath } from "next/cache";
import type { TodoStatus } from "@prisma/client";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  createTodoSchema,
  todoStatusEnum,
  updateTodoSchema,
} from "@/lib/validations/todo";

export interface TodoActionState {
  success?: boolean;
  error?: string;
  fieldErrors?: Record<string, string[]>;
}

function collectFieldErrors(
  issues: Array<{ path: PropertyKey[]; message: string }>
): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form");
    fieldErrors[key] = [...(fieldErrors[key] ?? []), issue.message];
  }
  return fieldErrors;
}

function revalidateTodoPaths() {
  revalidatePath("/employee/todo");
  revalidatePath("/employee");
  revalidatePath("/admin/todo");
}

/**
 * Adds a personal To-Do item scoped strictly to the logged-in user.
 */
export async function createTodoAction(
  _prevState: TodoActionState,
  formData: FormData
): Promise<TodoActionState> {
  const user = await requireAuth();

  const parsed = createTodoSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    notes: formData.get("notes") ?? "",
    priority: formData.get("priority") ?? "MEDIUM",
    status: formData.get("status") ?? "PENDING",
    dueDate: String(formData.get("dueDate") ?? ""),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Please check the fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  await prisma.personalTodo.create({
    data: {
      title: parsed.data.title,
      description: parsed.data.description,
      notes: parsed.data.notes,
      priority: parsed.data.priority,
      status: parsed.data.status,
      isCompleted: parsed.data.isCompleted,
      dueDate: parsed.data.dueDate,
      userId: user.id,
    },
  });

  revalidateTodoPaths();
  return { success: true };
}

/**
 * Updates a personal To-Do item after verifying ownership.
 */
export async function updateTodoAction(
  _prevState: TodoActionState,
  formData: FormData
): Promise<TodoActionState> {
  const user = await requireAuth();

  const parsed = updateTodoSchema.safeParse({
    todoId: formData.get("todoId"),
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    notes: formData.get("notes") ?? "",
    priority: formData.get("priority") ?? "MEDIUM",
    status: formData.get("status") ?? "PENDING",
    dueDate: String(formData.get("dueDate") ?? ""),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Please check the fields.",
      fieldErrors: collectFieldErrors(parsed.error.issues),
    };
  }

  const existing = await prisma.personalTodo.findFirst({
    where: { id: parsed.data.todoId, userId: user.id },
    select: { id: true },
  });

  if (!existing) {
    return { error: "To-Do item not found." };
  }

  await prisma.personalTodo.update({
    where: { id: parsed.data.todoId },
    data: {
      title: parsed.data.title,
      description: parsed.data.description,
      notes: parsed.data.notes,
      priority: parsed.data.priority,
      status: parsed.data.status,
      isCompleted: parsed.data.isCompleted,
      dueDate: parsed.data.dueDate,
    },
  });

  revalidateTodoPaths();
  return { success: true };
}

/**
 * Toggles completion status on a personal To-Do item owned by the logged-in user.
 */
export async function toggleTodoAction(
  todoId: string,
  nextCompleted: boolean
): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();

  const updated = await prisma.personalTodo.updateMany({
    where: { id: todoId, userId: user.id },
    data: {
      isCompleted: nextCompleted,
      status: nextCompleted ? "COMPLETED" : "PENDING",
    },
  });

  if (updated.count === 0) {
    return { success: false, error: "To-Do item not found." };
  }

  revalidateTodoPaths();
  return { success: true };
}

/**
 * Updates the workflow status (PENDING, IN_PROGRESS, COMPLETED) of a personal To-Do item.
 */
export async function updateTodoStatusAction(
  todoId: string,
  nextStatus: TodoStatus
): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();

  const parsed = todoStatusEnum.safeParse(nextStatus);
  if (!parsed.success) {
    return { success: false, error: "Invalid To-Do status." };
  }

  const updated = await prisma.personalTodo.updateMany({
    where: { id: todoId, userId: user.id },
    data: {
      status: parsed.data,
      isCompleted: parsed.data === "COMPLETED",
    },
  });

  if (updated.count === 0) {
    return { success: false, error: "To-Do item not found." };
  }

  revalidateTodoPaths();
  return { success: true };
}

/**
 * Deletes a personal To-Do item owned by the logged-in user.
 */
export async function deleteTodoAction(
  todoId: string
): Promise<{ success: boolean; error?: string }> {
  const user = await requireAuth();

  const deleted = await prisma.personalTodo.deleteMany({
    where: { id: todoId, userId: user.id },
  });

  if (deleted.count === 0) {
    return { success: false, error: "To-Do item not found." };
  }

  revalidateTodoPaths();
  return { success: true };
}
