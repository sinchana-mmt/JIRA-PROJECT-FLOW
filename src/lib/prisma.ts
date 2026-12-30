import "server-only";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Shared PrismaClient singleton to prevent exhausting connection pools during
 * Next.js hot reloads in development.
 */
const existingClient = globalForPrisma.prisma;
const hasCurrentDelegates = Boolean(
  existingClient &&
    "customer" in existingClient &&
    typeof existingClient.customer?.count === "function" &&
    "customerBranch" in existingClient &&
    typeof existingClient.customerBranch?.count === "function" &&
    "customerIssue" in existingClient &&
    typeof existingClient.customerIssue?.count === "function" &&
    "shareLink" in existingClient &&
    typeof existingClient.shareLink?.count === "function"
);

export const prisma =
  (hasCurrentDelegates ? existingClient : undefined) ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
