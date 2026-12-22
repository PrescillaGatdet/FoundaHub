import Link from "next/link";

// The Founda mark: two offset blocks, one stacked on the other's shoulder,
// for founders building on each other's work. Drawn, not lettered.
export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden className="shrink-0">
      <rect width="28" height="28" rx="6" className="fill-brand" />
      <rect x="7" y="13" width="9" height="8" rx="1.5" fill="white" />
      <rect x="12" y="7" width="9" height="8" rx="1.5" fill="white" fillOpacity="0.72" />
    </svg>
  );
}

export function Logo({ href = "/", size = 26 }: { href?: string; size?: number }) {
  return (
    <Link href={href} className="flex items-center gap-2 rounded-md" aria-label="Founda home">
      <LogoMark size={size} />
      <span className="text-[17px] font-bold tracking-tight text-ink">Founda</span>
    </Link>
  );
}
