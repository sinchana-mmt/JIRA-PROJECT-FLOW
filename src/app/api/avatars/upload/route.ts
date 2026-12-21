import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import {
  MAX_AVATAR_BYTES,
  validateJpgProfilePicture,
} from "@/lib/file-validation";
import { prisma } from "@/lib/prisma";
import {
  AVATAR_FILENAME_PATTERN,
  buildSafeAvatarFilename,
  deleteAvatarFile,
  saveAvatarFile,
} from "@/lib/storage";

function extractLocalAvatarFilename(imageUrl: string | null | undefined): string | null {
  if (!imageUrl) return null;
  const prefix = "/api/avatars/";
  if (!imageUrl.startsWith(prefix)) return null;
  const candidate = imageUrl.slice(prefix.length);
  return AVATAR_FILENAME_PATTERN.test(candidate) ? candidate : null;
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart form data." },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  const saveToSelf = String(formData.get("saveToSelf") ?? "") === "true";

  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Please select a JPG image to upload." },
      { status: 400 }
    );
  }

  if (file.size === 0) {
    return NextResponse.json(
      { error: "Uploaded JPG image is empty." },
      { status: 400 }
    );
  }

  if (file.size >= MAX_AVATAR_BYTES) {
    return NextResponse.json(
      { error: "Profile picture must be smaller than 10 MB." },
      { status: 400 }
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const check = validateJpgProfilePicture({
    filename: file.name,
    mimeType: file.type,
    buffer,
  });

  if (!check.valid) {
    return NextResponse.json({ error: check.error }, { status: 400 });
  }

  const filename = buildSafeAvatarFilename();
  const avatarUrl = `/api/avatars/${filename}`;

  try {
    await saveAvatarFile(filename, buffer);
  } catch (error) {
    console.error("Save avatar error:", error);
    return NextResponse.json(
      { error: "Unable to save profile picture right now." },
      { status: 500 }
    );
  }

  if (saveToSelf) {
    const previousFilename = extractLocalAvatarFilename(user.image);
    try {
      await prisma.user.update({
        where: { id: user.id },
        data: { image: avatarUrl },
      });
      if (previousFilename && previousFilename !== filename) {
        const stillUsed = await prisma.user.count({
          where: { image: `/api/avatars/${previousFilename}` },
        });
        if (stillUsed === 0) {
          await deleteAvatarFile(previousFilename).catch(() => undefined);
        }
      }
      revalidatePath("/admin", "layout");
      revalidatePath("/employee", "layout");
      revalidatePath("/employee/profile");
      revalidatePath("/admin/settings");
    } catch (error) {
      await deleteAvatarFile(filename).catch(() => undefined);
      console.error("Update user avatar error:", error);
      return NextResponse.json(
        { error: "Unable to update profile picture in database." },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ url: avatarUrl }, { status: 201 });
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  const previousFilename = extractLocalAvatarFilename(user.image);
  await prisma.user.update({
    where: { id: user.id },
    data: { image: null },
  });

  if (previousFilename) {
    const stillUsed = await prisma.user.count({
      where: { image: `/api/avatars/${previousFilename}` },
    });
    if (stillUsed === 0) {
      await deleteAvatarFile(previousFilename).catch(() => undefined);
    }
  }

  revalidatePath("/admin", "layout");
  revalidatePath("/employee", "layout");
  revalidatePath("/employee/profile");
  revalidatePath("/admin/settings");

  return NextResponse.json({ success: true });
}
