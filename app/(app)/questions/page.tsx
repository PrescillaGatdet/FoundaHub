import Link from "next/link";
import { QuestionCard } from "@/components/QuestionCard";
import { TagChip } from "@/components/TagChip";
import { getQuestionFeed, getTags, getTag } from "@/lib/data/questions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Q&A Discussions" };

export default async function QuestionsPage({
  searchParams,
}: {
  searchParams: Promise<{ tag?: string | string[]; sort?: string | string[] }>;
}) {
  const raw = await searchParams;
  const tag = (Array.isArray(raw.tag) ? raw.tag[0] : raw.tag)?.slice(0, 60);
  const sortMode = (Array.isArray(raw.sort) ? raw.sort[0] : raw.sort) === "votes" ? "votes" : "newest";

  const [tags, activeTag, questions] = await Promise.all([
    getTags(),
    tag ? getTag(tag) : Promise.resolve(null),
    getQuestionFeed({ tagSlug: tag, sort: sortMode }),
  ]);
  const byKind = (kind: string) => tags.filter((t) => t.kind === kind);
  const sortHref = (sort?: string) => {
    const p = new URLSearchParams({ ...(tag && { tag }), ...(sort && { sort }) });
    return p.toString() ? `/questions?${p}` : "/questions";
  };

  return (
    <div className="flex gap-6">
      <div className="min-w-0 max-w-[720px] flex-1 space-y-3">
        <header className="flex flex-wrap items-end justify-between gap-3 pb-1">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-ink">{activeTag ? `${activeTag.name} questions` : "Q&A Discussions"}</h1>
            <p className="mt-1 text-sm text-muted">Ask what you&apos;d rather not ask in public. Experienced founders answer, and no question is too basic.</p>
          </div>
          <Link href="/ask" className="btn-primary">
            Ask a question
          </Link>
        </header>

        <div className="flex flex-wrap items-center gap-1">
          {[
            [undefined, "Newest"],
            ["votes", "Top voted"],
          ].map(([value, label]) => {
            const active = (value ?? "newest") === sortMode;
            return (
              <Link
                key={label}
                href={sortHref(value)}
                aria-current={active ? "page" : undefined}
                className={`h-8 rounded-md px-3 text-sm font-semibold leading-8 ${active ? "bg-ink text-surface" : "text-muted hover:bg-surface-3 hover:text-ink"}`}
              >
                {label}
              </Link>
            );
          })}
          {activeTag && (
            <Link href={sortMode === "votes" ? "/questions?sort=votes" : "/questions"} className="ml-2 text-sm font-medium text-muted hover:text-ink">
              Clear {activeTag.name} filter
            </Link>
          )}
          <span className="ml-auto text-xs text-muted">
            {questions.length} {questions.length === 1 ? "question" : "questions"}
          </span>
        </div>

        {questions.length === 0 ? (
          <div className="card px-6 py-12 text-center">
            <p className="font-semibold text-ink">No questions here yet</p>
            <Link href="/ask" className="link mt-2 inline-block text-sm">
              Be the first to ask
            </Link>
          </div>
        ) : (
          questions.map((q) => <QuestionCard key={q.id} q={q} />)
        )}
      </div>

      <aside className="hidden w-[260px] shrink-0 space-y-3 xl:block" aria-label="Browse by tag">
        {[
          { heading: "Tools", kind: "tool" },
          { heading: "Topics", kind: "topic" },
          { heading: "Industries", kind: "industry" },
        ].map(({ heading, kind }) => {
          const group = byKind(kind);
          if (group.length === 0) return null;
          return (
            <section key={kind} className="card p-4">
              <h2 className="section-title mb-3 text-sm">{heading}</h2>
              <div className="flex flex-wrap gap-1.5">
                {group.map((t) => (
                  <TagChip key={t.slug} name={t.name} slug={t.slug} active={t.slug === tag} />
                ))}
              </div>
            </section>
          );
        })}
      </aside>
    </div>
  );
}
