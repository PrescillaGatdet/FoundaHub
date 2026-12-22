// A member's photo, or their initials on a muted colour when they have not
// added one. Never an emoji or a generated face.

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase();
}

export function Avatar({
  name,
  image,
  color = "#5B6B73",
  size = 40,
  square = false,
  className = "",
}: {
  name: string;
  image?: string | null;
  color?: string;
  size?: number;
  /** Companies and groups use a rounded square; people are round. */
  square?: boolean;
  className?: string;
}) {
  const shape = square ? "rounded-md" : "rounded-full";
  const style = { width: size, height: size };

  if (image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- R2 URLs, sized by the caller
      <img
        src={image}
        alt=""
        width={size}
        height={size}
        className={`${shape} shrink-0 object-cover ${className}`}
        style={style}
      />
    );
  }

  return (
    <span
      aria-hidden
      className={`${shape} inline-flex shrink-0 select-none items-center justify-center font-semibold text-white ${className}`}
      style={{ ...style, background: color, fontSize: Math.max(10, Math.round(size * 0.38)), letterSpacing: "0.02em" }}
    >
      {initials(name)}
    </span>
  );
}
