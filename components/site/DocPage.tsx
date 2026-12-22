export function DocPage({ title, updated, children }: { title: string; updated?: string; children: React.ReactNode }) {
  return (
    <div className="bg-surface">
      <article className="mx-auto max-w-2xl px-5 py-16">
        <h1 className="text-3xl font-semibold tracking-tight text-ink">{title}</h1>
        {updated && <p className="mt-2 text-sm text-subtle">{updated}</p>}
        <div className="mt-8 space-y-4 text-[15px] leading-relaxed text-muted [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-ink">
          {children}
        </div>
      </article>
    </div>
  );
}
