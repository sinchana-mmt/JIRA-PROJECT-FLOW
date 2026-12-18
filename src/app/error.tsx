"use client";

import { ErrorFallbackCard } from "@/components/ErrorFallbackCard";

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorFallbackCard
      title="Unable to complete request"
      description="A temporary network or server issue interrupted loading this page. Your saved data is safe."
      homeHref="/"
      homeLabel="Back to Home"
      onRetry={reset}
    />
  );
}
