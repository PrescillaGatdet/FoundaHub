import Link from "next/link";
import { Search } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { search } from "@/lib/data/people";
import { shortAgo } from "@/lib/format";

export const metadata = { title: "Search" };

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim();
  const r = await search(q);
  const total = r.people.length + r.posts.length + r.questions.length;

  return (
    <div className="max-w-[720px] space-y-3">
      <form action="/search" role="search" className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" aria-hidden />
        <label htmlFor="q" className="sr-only">
          Search
        </label>
        <input id="q" name="q" type="search" defaultValue={q} autoFocus={!q} placeholder="Search people, posts and questions" className="input h-11 pl-10" />
      </form>

      {q.length < 2 ? (
        <p className="px-1 text-sm text-muted">Type at least two characters.</p>
      ) : total === 0 ? (
        <div className="card px-6 py-12 text-center">
          <p className="font-semibold text-ink">No results for &ldquo;{q}&rdquo;</p>
          <p className="mt-1 text-sm text-muted">Try a name, a company, or a topic like pricing or hiring.</p>
        </div>
      ) : (
        <>
          {r.people.length > 0 && (
            <section className="card" aria-labelledby="s-people">
              <h2 id="s-people" className="section-title border-b border-line px-5 py-3">
                People
              </h2>
              <ul className="divide-y divide-line">
                {r.people.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/people/${p.slug}`} className="flex items-center gap-3 px-5 py-3 hover:bg-surface-2">
                      <Avatar name={p.name} image={p.image} color={p.color} size={40} />
                      <span className="min-w-0">
                        <span className="block font-semibold text-ink">{p.name}</span>
                        <span className="block truncate text-sm text-muted">{p.headline}</span>
                      </span>
                      <span className="chip ml-auto">{p.role}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {r.questions.length > 0 && (
            <section className="card" aria-labelledby="s-questions">
              <h2 id="s-questions" className="section-title border-b border-line px-5 py-3">
                Questions
              </h2>
              <ul className="divide-y divide-line">
                {r.questions.map((x) => (
                  <li key={x.id}>
                    <Link href={`/questions/${x.id}`} className="block px-5 py-3 hover:bg-surface-2">
                      <span className="block font-medium text-ink">{x.title}</span>
                      <span className="text-xs text-muted">
                        {x.answerCount} {x.answerCount === 1 ? "answer" : "answers"} · {shortAgo(x.createdAt)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {r.posts.length > 0 && (
            <section className="card" aria-labelledby="s-posts">
              <h2 id="s-posts" className="section-title border-b border-line px-5 py-3">
                Posts
              </h2>
              <ul className="divide-y divide-line">
                {r.posts.map((p) => (
                  <li key={p.id} className="flex gap-3 px-5 py-3">
                    <Avatar name={p.author.name} image={p.author.image} color={p.author.color} size={32} />
                    <div className="min-w-0">
                      <p className="text-sm">
                        <Link href={`/people/${p.author.slug}`} className="font-semibold text-ink hover:underline">
                          {p.author.name}
                        </Link>{" "}
                        <span className="text-xs text-subtle">· {shortAgo(p.createdAt)}</span>
                      </p>
                      <p className="mt-0.5 line-clamp-3 text-sm text-ink">{p.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
