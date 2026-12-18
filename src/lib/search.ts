import "server-only";
import { prisma } from "@/lib/prisma";
import {
  runGlobalSearch,
  type ExecuteGlobalSearchInput,
} from "@/lib/search-query";
import type { GlobalSearchResponse } from "@/lib/search-types";

export type { ExecuteGlobalSearchInput };

export async function executeGlobalSearch(
  input: ExecuteGlobalSearchInput,
): Promise<GlobalSearchResponse> {
  return runGlobalSearch(prisma, input);
}
