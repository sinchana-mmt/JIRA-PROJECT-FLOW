import Link from "next/link";
import { Workflow } from "lucide-react";

interface BrandLogoProps {
  /** Whether to render light text for dark surfaces such as the footer. */
  variant?: "dark" | "light";
  /** Target path when clicking the brand logo. */
  href?: string;
  /** Compact mode hides the subtitle tag if any. */
  size?: "sm" | "md";
}

/**
 * Reusable ProjectFlow brand mark with icon badge and wordmark.
 */
export function BrandLogo({
  variant = "dark",
  href = "/",
  size = "md",
}: BrandLogoProps) {
  const iconBoxSize = size === "sm" ? "h-8 w-8 rounded-lg" : "h-9 w-9 rounded-xl";
  const iconSize = size === "sm" ? "h-4 w-4" : "h-5 w-5";
  const textSize = size === "sm" ? "text-lg" : "text-xl";

  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
    >
      <span
        className={`${iconBoxSize} flex items-center justify-center bg-primary text-primary-foreground shadow-xs transition-transform duration-200 group-hover:scale-105`}
      >
        <Workflow className={`${iconSize} text-accent`} aria-hidden="true" />
      </span>
      <span
        className={`${textSize} font-semibold tracking-tight ${
          variant === "light" ? "text-primary-foreground" : "text-foreground"
        }`}
      >
        Project
        <span className="text-accent">
          Flow
        </span>
      </span>
    </Link>
  );
}
