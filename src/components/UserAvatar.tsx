"use client";

import { useState, useRef, useEffect, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";

interface UserAvatarProps {
  name: string | null;
  email: string;
  image?: string | null;
  size?: "sm" | "md" | "lg";
}

function getInitials(name: string | null, email: string): string {
  const source = name?.trim() || email;
  const parts = source.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

const SIZE_CLASSES: Record<NonNullable<UserAvatarProps["size"]>, string> = {
  sm: "h-8 w-8 rounded-lg text-xs",
  md: "h-10 w-10 rounded-xl text-sm",
  lg: "h-14 w-14 rounded-2xl text-base",
};

const PREVIEW_WIDTH = 224;
const PREVIEW_HEIGHT = 264;
const emptySubscribe = () => () => {};

/**
 * Shared avatar displaying the user's visible profile photo (with enlarged hover preview)
 * or a warm charcoal initials badge when no image is set.
 */
export function UserAvatar({
  name,
  email,
  image,
  size = "sm",
}: UserAvatarProps) {
  const displayName = name?.trim() || email;
  const sizeClass = SIZE_CLASSES[size];
  const triggerRef = useRef<HTMLSpanElement>(null);

  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [hoverPos, setHoverPos] = useState<{ top: number; left: number } | null>(
    null
  );
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const hasValidImage = Boolean(image && failedSrc !== image);

  const showPreview = () => {
    if (!hasValidImage || !triggerRef.current || typeof window === "undefined") {
      return;
    }
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const top =
      spaceBelow >= PREVIEW_HEIGHT + 12 || rect.top < PREVIEW_HEIGHT + 12
        ? Math.min(window.innerHeight - PREVIEW_HEIGHT - 8, rect.bottom + 8)
        : Math.max(8, rect.top - PREVIEW_HEIGHT - 8);

    const left = Math.max(
      8,
      Math.min(rect.left, window.innerWidth - PREVIEW_WIDTH - 12)
    );
    setHoverPos({ top, left });
  };

  const hidePreview = () => {
    setHoverPos(null);
  };

  useEffect(() => {
    if (!hoverPos) return;
    const closeOnScroll = () => setHoverPos(null);
    window.addEventListener("scroll", closeOnScroll, true);
    return () => window.removeEventListener("scroll", closeOnScroll, true);
  }, [hoverPos]);

  if (hasValidImage && image) {
    return (
      <>
        <span
          ref={triggerRef}
          onMouseEnter={showPreview}
          onMouseLeave={hidePreview}
          onFocus={showPreview}
          onBlur={hidePreview}
          tabIndex={0}
          aria-label={`${displayName} profile picture preview`}
          className={`relative inline-flex shrink-0 ${sizeClass} cursor-pointer overflow-hidden border border-border bg-secondary transition-transform duration-150 hover:scale-105 hover:ring-2 hover:ring-accent/60 focus:outline-none focus:ring-2 focus:ring-ring`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image}
            alt={displayName}
            referrerPolicy="no-referrer"
            onError={() => setFailedSrc(image)}
            className="h-full w-full object-cover"
          />
        </span>

        {isMounted &&
          hoverPos &&
          createPortal(
            <div
              role="tooltip"
              style={{ top: hoverPos.top, left: hoverPos.left, width: PREVIEW_WIDTH }}
              className="pointer-events-none fixed z-[100] rounded-2xl border border-border bg-white p-2 shadow-2xl ring-1 ring-primary/10"
            >
              <div className="aspect-square w-full overflow-hidden rounded-xl border border-border bg-background">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image}
                  alt={displayName}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
              <p className="mt-2 truncate px-1 text-center text-xs font-semibold text-foreground">
                {displayName}
              </p>
            </div>,
            document.body
          )}
      </>
    );
  }

  return (
    <span
      className={`${sizeClass} flex shrink-0 items-center justify-center bg-primary font-bold text-white shadow-2xs`}
    >
      {getInitials(name, email)}
    </span>
  );
}
