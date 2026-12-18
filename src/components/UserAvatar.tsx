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

/**
 * Shared avatar displaying the user's profile image or an indigo/blue initials badge.
 */
export function UserAvatar({
  name,
  email,
  image,
  size = "sm",
}: UserAvatarProps) {
  const displayName = name?.trim() || email;
  const sizeClass = SIZE_CLASSES[size];

  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={image}
        alt={displayName}
        referrerPolicy="no-referrer"
        className={`${sizeClass} shrink-0 object-cover border border-border`}
      />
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
