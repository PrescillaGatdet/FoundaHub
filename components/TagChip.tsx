import Link from "next/link";

// Tags are neutral chips; the active filter uses the brand colour. Per-tag
// colours are kept in the data but not shown, so lists stay calm.
export function TagChip({ name, slug, active }: { name: string; slug?: string; color?: string; active?: boolean }) {
  const cls = `chip ${active ? "bg-brand-soft text-brand-text" : ""}`;
  if (!slug) return <span className={cls}>{name}</span>;
  return (
    <Link href={`/questions?tag=${slug}`} aria-current={active ? "true" : undefined} className={`${cls} hover:text-ink`}>
      {name}
    </Link>
  );
}
