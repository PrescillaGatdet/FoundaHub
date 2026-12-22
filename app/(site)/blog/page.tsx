import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { FeaturedPost, PostCard } from "@/components/blog/PostBits";
import { listBlogTags, listPublishedPosts, siteUrl } from "@/lib/data/blog";

type Search = Promise<Record<"tag" | "page", string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const DESCRIPTION =
  "Practical playbooks from founders building in Canada and the US: fundraising, incorporation, pricing, hiring and the work in between.";

export async function generateMetadata({ searchParams }: { searchParams: Search }): Promise<Metadata> {
  const raw = await searchParams;
  const tag = one(raw.tag);
  const page = Number(one(raw.page)) || 1;
  // Filtered and later pages point search engines at the main index.
  const canonical = `${siteUrl()}/blog`;
  return {
    title: "Blog",
    description: DESCRIPTION,
    alternates: { canonical },
    robots: tag || page > 1 ? { index: false, follow: true } : undefined,
    openGraph: { type: "website", url: canonical, title: "The Founda Blog", description: DESCRIPTION, siteName: "Founda" },
    twitter: { card: "summary", title: "The Founda Blog", description: DESCRIPTION },
  };
}

export default async function BlogIndex({ searchParams }: { searchParams: Search }) {
  const raw = await searchParams;
  const tagSlug = one(raw.tag).slice(0, 60);
  const [{ posts, page, pages, tag }, tags] = await Promise.all([
    listPublishedPosts({ tag: tagSlug || undefined, page: Number(one(raw.page)) || 1 }),
    listBlogTags(),
  ]);
  const featured = page === 1 && !tag ? posts[0] : undefined;
  const rest = featured ? posts.slice(1) : posts;
  const href = (p: number) => {
    const q = new URLSearchParams();
    if (tag) q.set("tag", tag.slug);
    if (p > 1) q.set("page", String(p));
    const s = q.toString();
    return s ? `/blog?${s}` : "/blog";
  };

  return (
    <div className="bg-bg">
      <div className="mx-auto max-w-6xl px-5 pb-20 pt-12 sm:pt-16">
        <header className="flex flex-wrap items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="eyebrow">The Founda Blog</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Playbooks from founders who have done it</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-muted sm:text-base">{DESCRIPTION}</p>
          </div>
          <Link href="/stories/new" className="btn-ghost">
            Write for Founda
          </Link>
        </header>

        {tags.length > 0 && (
          <nav aria-label="Topics" className="mt-8 flex flex-wrap items-center gap-1.5">
            <Link
              href="/blog"
              aria-current={!tag ? "page" : undefined}
              className={`chip h-7 px-2.5 ${!tag ? "bg-brand-soft text-brand-text" : "hover:text-ink"}`}
            >
              All topics
            </Link>
            {tags.map((t) => {
              const active = tag?.id === t.id;
              return (
                <Link
                  key={t.id}
                  href={active ? "/blog" : `/blog?tag=${t.slug}`}
                  aria-current={active ? "page" : undefined}
                  className={`chip h-7 px-2.5 ${active ? "bg-brand-soft text-brand-text" : "hover:text-ink"}`}
                >
                  {t.name}
                </Link>
              );
            })}
          </nav>
        )}

        {posts.length === 0 ? (
          <div className="card mt-8 px-6 py-14 text-center">
            <p className="font-semibold text-ink">{tag ? `Nothing on ${tag.name} yet` : "No posts yet"}</p>
            <p className="mt-1 text-sm text-muted">
              {tag ? (
                <>
                  Try another topic, or{" "}
                  <Link href="/blog" className="link">
                    see everything
                  </Link>
                  .
                </>
              ) : (
                "The first playbooks are on their way."
              )}
            </p>
          </div>
        ) : (
          <div className="mt-8 space-y-6">
            {featured && <FeaturedPost post={featured} />}
            {rest.length > 0 && (
              <ul className="grid gap-5 sm:grid-cols-2">
                {rest.map((p) => (
                  <li key={p.id}>
                    <PostCard post={p} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {pages > 1 && (
          <nav aria-label="Pages" className="mt-10 flex items-center justify-between border-t border-line pt-6 text-sm">
            {page > 1 ? (
              <Link href={href(page - 1)} className="btn-ghost btn-sm">
                Newer posts
              </Link>
            ) : (
              <span />
            )}
            <span className="text-muted">
              Page {page} of {pages}
            </span>
            {page < pages ? (
              <Link href={href(page + 1)} className="btn-ghost btn-sm">
                Older posts
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}

        <section className="mt-14 rounded-lg border border-line bg-surface px-6 py-8 sm:flex sm:items-center sm:justify-between sm:gap-8 sm:px-8">
          <div className="max-w-xl">
            <h2 className="text-lg font-semibold tracking-tight text-ink">Write for Founda</h2>
            <p className="mt-1.5 text-[15px] leading-relaxed text-muted">
              Figured something out the hard way? Members can send us a story. We read every one, help with edits, and publish the ones
              other founders can put to work.
            </p>
          </div>
          <Link href="/stories/new" className="btn-primary mt-5 shrink-0 sm:mt-0">
            Start a story
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </section>
      </div>
    </div>
  );
}
