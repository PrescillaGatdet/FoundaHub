import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import type { AuthorDTO, PostCardDTO, PostStatus, TagDTO } from "@/lib/data/blog";

// Shared pieces for the public blog and the signed-in story pages. Server-safe
// (no hooks), so both sides can use them.

const DATE = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/Toronto" });
const SHORT_DATE = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "America/Toronto" });

export const formatPostDate = (d: Date) => DATE.format(d);
export const formatShortDate = (d: Date) => SHORT_DATE.format(d);

export function Byline({ author, date, minutes, size = 36 }: { author: AuthorDTO; date: Date; minutes: number; size?: number }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar name={author.name} image={author.image} color={author.color} size={size} />
      <div className="min-w-0 text-sm leading-tight">
        <p className="truncate font-semibold text-ink">{author.name}</p>
        <p className="mt-0.5 text-muted">
          <time dateTime={date.toISOString()}>{formatPostDate(date)}</time>
          <span aria-hidden> · </span>
          {minutes} min read
        </p>
      </div>
    </div>
  );
}

export function TagLinks({ tags }: { tags: TagDTO[] }) {
  if (!tags.length) return null;
  return (
    <ul className="flex flex-wrap gap-1.5">
      {tags.map((t) => (
        <li key={t.id}>
          <Link href={`/blog?tag=${t.slug}`} className="chip hover:text-ink">
            {t.name}
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** A post in a list. No cover image means a clean text card, never a placeholder. */
export function PostCard({ post }: { post: PostCardDTO }) {
  return (
    <article className="card group relative flex h-full flex-col overflow-hidden transition-colors hover:border-line-strong">
      {post.coverImage && (
        <div className="aspect-[16/9] overflow-hidden border-b border-line bg-surface-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- member upload on R2 */}
          <img src={post.coverImage} alt="" className="h-full w-full object-cover" loading="lazy" />
        </div>
      )}
      <div className="flex flex-1 flex-col p-5">
        {post.tags[0] && <p className="eyebrow">{post.tags[0].name}</p>}
        <h3 className="mt-1.5 text-[17px] font-semibold leading-snug tracking-tight text-ink">
          <Link href={`/blog/${post.slug}`} className="after:absolute after:inset-0 group-hover:underline">
            {post.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-muted">{post.excerpt}</p>
        <div className="mt-auto pt-5">
          <Byline author={post.author} date={post.publishedAt} minutes={post.readingMinutes} size={28} />
        </div>
      </div>
    </article>
  );
}

export function FeaturedPost({ post }: { post: PostCardDTO }) {
  return (
    <article
      className={`card group relative grid overflow-hidden transition-colors hover:border-line-strong ${post.coverImage ? "md:grid-cols-[1.15fr_1fr]" : ""}`}
    >
      {post.coverImage && (
        <div className="aspect-[16/9] overflow-hidden border-b border-line bg-surface-3 md:aspect-auto md:border-b-0 md:border-r">
          {/* eslint-disable-next-line @next/next/no-img-element -- member upload on R2 */}
          <img src={post.coverImage} alt="" className="h-full w-full object-cover" />
        </div>
      )}
      <div className={`flex flex-col p-6 sm:p-8 ${post.coverImage ? "" : "max-w-3xl"}`}>
        <p className="eyebrow">Latest{post.tags[0] ? ` · ${post.tags[0].name}` : ""}</p>
        <h2 className="mt-2 text-2xl font-semibold leading-tight tracking-tight text-ink sm:text-[28px]">
          <Link href={`/blog/${post.slug}`} className="after:absolute after:inset-0 group-hover:underline">
            {post.title}
          </Link>
        </h2>
        <p className="mt-3 text-[15px] leading-relaxed text-muted sm:text-base">{post.excerpt}</p>
        <div className="mt-auto pt-6">
          <Byline author={post.author} date={post.publishedAt} minutes={post.readingMinutes} />
        </div>
      </div>
    </article>
  );
}

const STATUS_STYLE: Record<PostStatus, string> = {
  draft: "bg-surface-3 text-muted",
  in_review: "bg-warning-soft text-warning",
  published: "bg-success-soft text-success",
};
const STATUS_TEXT: Record<PostStatus, string> = { draft: "Draft", in_review: "In review", published: "Published" };

export function StatusChip({ status }: { status: PostStatus }) {
  return <span className={`inline-flex h-6 items-center rounded-md px-2 text-xs font-semibold ${STATUS_STYLE[status]}`}>{STATUS_TEXT[status]}</span>;
}
