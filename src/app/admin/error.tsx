"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ErrorFallbackCard } from "@/components/ErrorFallbackCard";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  return (
    <ErrorFallbackCard
      title="Admin Workspace Error"
      description="Could not load the requested admin data. Please verify database connectivity and try again."
      homeHref="/admin"
      homeLabel="Admin Dashboard"
      onRetry={() => {
        startTransition(() => {
          router.refresh();
          reset();
        });
      }}
    />
  );
}
