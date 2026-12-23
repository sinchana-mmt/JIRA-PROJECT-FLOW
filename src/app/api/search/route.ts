import { NextResponse } from "next/server";
import { Role } from "@prisma/client";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { executeGlobalSearch } from "@/lib/search";
import type { SearchResultType } from "@/lib/search-types";

const searchParamsSchema = z.object({
  q: z.string().trim().max(120, "Search query is too long").default(""),
  type: z
    .enum([
      "ALL",
      "CUSTOMER",
      "BRANCH",
      "PROJECT",
      "TASK",
      "ISSUE_KEY",
      "EMPLOYEE",
    ])
    .default("ALL"),
  page: z.coerce.number().int().min(1).max(100).default(1),
  pageSize: z.coerce.number().int().min(1).max(20).default(8),
});

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 },
    );
  }

  const { searchParams } = new URL(request.url);
  const parsed = searchParamsSchema.safeParse({
    q: searchParams.get("q") ?? "",
    type: searchParams.get("type") ?? "ALL",
    page: searchParams.get("page") ?? 1,
    pageSize: searchParams.get("pageSize") ?? 8,
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ?? "Invalid search parameters.",
      },
      { status: 400 },
    );
  }

  const { q, type, page, pageSize } = parsed.data;

  if (type === "EMPLOYEE" && user.role !== Role.ADMIN) {
    return NextResponse.json(
      { error: "Employees cannot search the employee directory." },
      { status: 403 },
    );
  }

  try {
    const result = await executeGlobalSearch({
      user,
      query: q,
      type: type as SearchResultType,
      page,
      pageSize,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("Global search error:", error);
    return NextResponse.json(
      { error: "Unable to complete search right now. Please try again." },
      { status: 500 },
    );
  }
}
