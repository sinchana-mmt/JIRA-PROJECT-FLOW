import Link from "next/link";

interface BrandLogoProps {
  /** Whether to render light text for dark surfaces such as the footer. */
  variant?: "dark" | "light";
  /** Target path when clicking the brand logo. */
  href?: string;
  /** Compact mode renders slightly smaller mark and wordmark. */
  size?: "sm" | "md";
}

/**
 * Reusable Mysore Minds / ProjectFlow brand mark using the custom uploaded logo.
 */
export function BrandLogo({
  variant = "dark",
  href = "/",
  size = "md",
}: BrandLogoProps) {
  const iconBoxSize = size === "sm" ? "h-9 w-9 rounded-lg" : "h-10 w-10 rounded-xl";
  const textSize = size === "sm" ? "text-lg" : "text-xl";

  return (
    <Link
      href={href}
      className="inline-flex items-center gap-2.5 group focus:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-lg"
    >
      <span
        className={`${iconBoxSize} flex shrink-0 items-center justify-center overflow-hidden border border-border/80 bg-white p-0.5 shadow-xs transition-transform duration-200 group-hover:scale-105`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.jpg"
          alt="Mysore Minds logo"
          className="h-full w-full object-contain"
        />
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
