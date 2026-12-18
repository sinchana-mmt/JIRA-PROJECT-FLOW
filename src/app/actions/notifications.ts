"use server";

import { Role } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAuth, requireRole } from "@/lib/auth";
import {
  detectAndNotifyOverdueTasks,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "@/lib/notifications";

const notificationIdSchema = z.object({
  notificationId: z.string().trim().min(1, "Notification ID is required"),
});

export interface NotificationActionResult {
  success: boolean;
  message?: string;
}

export async function markNotificationReadAction(
  notificationId: string,
): Promise<NotificationActionResult> {
  const user = await requireAuth();
  const parsed = notificationIdSchema.safeParse({ notificationId });

  if (!parsed.success) {
    return { success: false, message: "Invalid notification identifier." };
  }

  await markNotificationAsRead(user.id, parsed.data.notificationId);

  revalidatePath("/admin", "layout");
  revalidatePath("/employee", "layout");
  revalidatePath("/admin/notifications");
  revalidatePath("/employee/notifications");

  return { success: true };
}

export async function markAllNotificationsReadAction(): Promise<NotificationActionResult> {
  const user = await requireAuth();

  await markAllNotificationsAsRead(user.id);

  revalidatePath("/admin", "layout");
  revalidatePath("/employee", "layout");
  revalidatePath("/admin/notifications");
  revalidatePath("/employee/notifications");

  return { success: true, message: "All notifications marked as read." };
}

export async function runOverdueCheckAction(): Promise<
  NotificationActionResult & {
    overdueTaskCount?: number;
    notificationsCreated?: number;
  }
> {
  await requireRole(Role.ADMIN);

  const result = await detectAndNotifyOverdueTasks();

  revalidatePath("/admin", "layout");
  revalidatePath("/employee", "layout");
  revalidatePath("/admin/notifications");
  revalidatePath("/employee/notifications");

  return {
    success: true,
    overdueTaskCount: result.overdueTaskCount,
    notificationsCreated: result.notificationsCreated,
    message:
      result.notificationsCreated > 0
        ? `Checked ${result.overdueTaskCount} overdue task(s) and created ${result.notificationsCreated} new notification(s).`
        : `Checked ${result.overdueTaskCount} overdue task(s). No new notifications were needed.`,
  };
}
