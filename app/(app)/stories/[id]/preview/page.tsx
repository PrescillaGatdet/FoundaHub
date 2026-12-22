import Link from "next/link";
import { notFound } from "next/navigation";
import { Byline, StatusChip, TagLinks } from "@/components/blog/PostBits";
import { getStoryForAuthor } from "@/lib/data/blog";
import { Markdown } from "@/lib/markdown";

export const metadata = { title: "Preview", robots: { index: false } };

// The author's (or staff's) view of a post before it is public. Same layout as
// the article, inside the app.
export default async function PreviewStoryPage({ params }: { params: Promise<{ id: string }> }) {
  const story = await getStoryForAuthor((await params).id);
  if (!story) notFound();

  return (
    <div className="max-w-[860px] space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-lg border border-line bg-surface-2 px-4 py-3">
        <StatusChip status={story.status} />
        <p className="text-sm text-muted">
          {story.status === "published" ? "This is live on the blog." : "Preview. Only you and the Founda team can see this."}
        </p>
        <div className="ml-auto flex gap-2">
          {story.canEdit && (
            <Link href={`/stories/${story.id}/edit`} className="btn-ghost btn-sm">
              Edit
            </Link>
          )}
          {story.status === "published" && story.slug && (
            <Link href={`/blog/${story.slug}`} className="btn-ghost btn-sm">
              Open on the blog
            </Link>
          )}
        </div>
      </div>

      <article className="card px-5 py-8 sm:px-10 sm:py-10">
        <div className="mx-auto max-w-[680px]">
          {story.tags[0] && <p className="eyebrow">{story.tags[0].name}</p>}
          <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-tight text-ink">{story.title}</h1>
          {story.excerpt && <p className="mt-4 text-lg leading-relaxed text-muted">{story.excerpt}</p>}
          <div className="mt-6 border-y border-line py-4">
            <Byline author={story.author} date={story.publishedAt ?? story.createdAt} minutes={story.readingMinutes} size={40} />
          </div>
          {story.coverImage && (
            <figure className="mt-8 overflow-hidden rounded-lg border border-line bg-surface-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- member upload on R2 */}
              <img src={story.coverImage} alt="" className="aspect-[16/9] w-full object-cover" />
            </figure>
          )}
          {story.body.trim() ? <Markdown source={story.body} className="mt-8" /> : <p className="mt-8 text-sm text-muted">No story text yet.</p>}
          {story.tags.length > 0 && (
            <div className="mt-10">
              <TagLinks tags={story.tags} />
            </div>
          )}
        </div>
      </article>
    </div>
  );
}
