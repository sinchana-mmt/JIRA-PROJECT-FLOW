"use client";

import { ErrorFallbackCard } from "@/components/ErrorFallbackCard";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorFallbackCard
      title="Admin Workspace Error"
      description="Could not load the requested admin data. Please verify database connectivity and try again."
      homeHref="/admin"
      homeLabel="Admin Dashboard"
      onRetry={reset}
    />
  );
}
