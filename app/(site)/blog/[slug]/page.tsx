import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { ArrowLeft } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Byline, PostCard, TagLinks } from "@/components/blog/PostBits";
import { getAuthIdentity } from "@/lib/data/auth";
import { getPublishedPost, getRelatedPosts, recordView, siteUrl } from "@/lib/data/blog";
import { Markdown } from "@/lib/markdown";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const post = await getPublishedPost((await params).slug);
  if (!post) return { title: "Post not found", robots: { index: false } };
  const url = `${siteUrl()}/blog/${post.slug}`;
  const images = post.coverImage ? [{ url: post.coverImage, alt: post.title }] : undefined;
  return {
    title: post.title,
    description: post.excerpt,
    authors: [{ name: post.author.name }],
    alternates: { canonical: url },
    openGraph: {
      type: "article",
      url,
      title: post.title,
      description: post.excerpt,
      siteName: "Founda",
      publishedTime: post.publishedAt.toISOString(),
      authors: [post.author.name],
      tags: post.tags.map((t) => t.name),
      images,
    },
    twitter: { card: post.coverImage ? "summary_large_image" : "summary", title: post.title, description: post.excerpt, images: post.coverImage ? [post.coverImage] : undefined },
  };
}

export default async function BlogPost({ params }: { params: Params }) {
  const post = await getPublishedPost((await params).slug);
  if (!post) notFound();

  const [related, identity] = await Promise.all([getRelatedPosts(post), getAuthIdentity()]);
  after(() => recordView(post.id));

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.excerpt,
    datePublished: post.publishedAt.toISOString(),
    author: { "@type": "Person", name: post.author.name },
    publisher: { "@type": "Organization", name: "Founda" },
    mainEntityOfPage: `${siteUrl()}/blog/${post.slug}`,
    ...(post.coverImage && { image: post.coverImage }),
  };

  return (
    <div className="bg-surface">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <article className="mx-auto max-w-[720px] px-5 pb-16 pt-10 sm:pt-14">
        <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden />
          All posts
        </Link>

        <header className="mt-6">
          {post.tags[0] && (
            <Link href={`/blog?tag=${post.tags[0].slug}`} className="eyebrow hover:text-ink">
              {post.tags[0].name}
            </Link>
          )}
          <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-[40px] sm:leading-[1.15]">{post.title}</h1>
          <p className="mt-4 text-lg leading-relaxed text-muted">{post.excerpt}</p>
          <div className="mt-6 border-y border-line py-4">
            <Byline author={post.author} date={post.publishedAt} minutes={post.readingMinutes} size={40} />
          </div>
        </header>

        {post.coverImage && (
          <figure className="mt-8 overflow-hidden rounded-lg border border-line bg-surface-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- member upload on R2 */}
            <img src={post.coverImage} alt="" className="aspect-[16/9] w-full object-cover" />
          </figure>
        )}

        <Markdown source={post.body} className="mt-8" />

        {post.tags.length > 0 && (
          <div className="mt-10">
            <TagLinks tags={post.tags} />
          </div>
        )}

        <aside aria-label="About the author" className="mt-10 flex gap-4 rounded-lg border border-line bg-surface-2 p-5">
          <Avatar name={post.author.name} image={post.author.image} color={post.author.color} size={52} />
          <div className="min-w-0">
            <p className="text-xs font-semibold text-subtle">Written by</p>
            <p className="mt-0.5 font-semibold text-ink">
              {identity ? (
                <Link href={`/people/${post.author.slug}`} className="hover:underline">
                  {post.author.name}
                </Link>
              ) : (
                post.author.name
              )}
            </p>
            {post.author.headline && <p className="text-sm text-muted">{post.author.headline}</p>}
            {post.author.bio && <p className="mt-2 text-sm leading-relaxed text-muted">{post.author.bio}</p>}
          </div>
        </aside>

        {!identity && (
          <section className="mt-8 rounded-lg border border-line px-5 py-5 sm:flex sm:items-center sm:justify-between sm:gap-6">
            <p className="text-[15px] leading-relaxed text-muted">
              <span className="font-semibold text-ink">Building something?</span> Founda is where founders in Canada and the US work alongside
              each other and ask the questions behind posts like this one.
            </p>
            <Link href="/sign-up" className="btn-secondary mt-4 shrink-0 sm:mt-0">
              Join Founda
            </Link>
          </section>
        )}
      </article>

      {related.length > 0 && (
        <section aria-labelledby="related" className="border-t border-line bg-bg">
          <div className="mx-auto max-w-6xl px-5 py-12">
            <div className="flex items-center justify-between gap-4">
              <h2 id="related" className="section-title">
                Keep reading
              </h2>
              <Link href="/blog" className="link text-sm">
                All posts
              </Link>
            </div>
            <ul className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((p) => (
                <li key={p.id}>
                  <PostCard post={p} />
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
