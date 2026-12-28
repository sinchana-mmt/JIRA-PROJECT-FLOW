"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { ErrorFallbackCard } from "@/components/ErrorFallbackCard";

export default function EmployeeError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  return (
    <ErrorFallbackCard
      title="Employee Workspace Error"
      description="Could not load this view right now. Please try again or return to your dashboard."
      homeHref="/employee"
      homeLabel="Employee Dashboard"
      onRetry={() => {
        startTransition(() => {
          router.refresh();
          reset();
        });
      }}
    />
  );
}
