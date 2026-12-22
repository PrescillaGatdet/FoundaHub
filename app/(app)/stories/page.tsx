import Link from "next/link";
import { PenLine } from "lucide-react";
import { deleteStoryAction, withdrawStoryAction } from "@/app/blog-actions";
import { StatusChip, formatShortDate } from "@/components/blog/PostBits";
import { ConfirmButton } from "@/components/blog/StoryActions";
import { getMyStories } from "@/lib/data/blog";

export const metadata = { title: "My stories" };

export default async function MyStoriesPage({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  const [stories, { sent }] = await Promise.all([getMyStories(), searchParams]);

  return (
    <div className="max-w-[860px] space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">My stories</h1>
          <p className="mt-1 text-sm text-muted">
            Write about something you figured out. The Founda team reads every story before it goes on the{" "}
            <Link href="/blog" className="link">
              blog
            </Link>
            .
          </p>
        </div>
        <Link href="/stories/new" className="btn-primary">
          <PenLine className="h-4 w-4" aria-hidden />
          New story
        </Link>
      </header>

      {sent === "1" && (
        <p role="status" className="rounded-md bg-success-soft px-4 py-3 text-sm text-success">
          Sent for review. We&apos;ll let you know when it&apos;s published or if we have notes.
        </p>
      )}

      {stories.length === 0 ? (
        <div className="card px-6 py-12 text-center">
          <p className="font-semibold text-ink">No stories yet</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-muted">
            The most useful posts are specific: a pricing call you got right, a hire you got wrong, what incorporating actually took.
          </p>
          <Link href="/stories/new" className="btn-primary mt-5">
            Start your first story
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {stories.map((s) => (
            <li key={s.id} className="card p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusChip status={s.status} />
                    <span className="text-xs text-subtle">
                      {s.status === "published" && s.publishedAt
                        ? `Published ${formatShortDate(s.publishedAt)} · ${s.viewCount.toLocaleString("en-US")} reads`
                        : s.status === "in_review" && s.submittedAt
                          ? `Sent ${formatShortDate(s.submittedAt)}`
                          : `Started ${formatShortDate(s.createdAt)}`}
                    </span>
                  </div>
                  <h2 className="mt-2 text-[16px] font-semibold leading-snug text-ink">{s.title}</h2>
                  {s.excerpt && <p className="mt-1 line-clamp-2 text-sm text-muted">{s.excerpt}</p>}
                </div>
              </div>

              {s.status === "draft" && s.reviewNote && (
                <div className="mt-4 rounded-md border border-line bg-surface-2 px-4 py-3">
                  <p className="text-xs font-semibold text-ink">Notes from the Founda team</p>
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted">{s.reviewNote}</p>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2">
                {s.status === "draft" && (
                  <>
                    <Link href={`/stories/${s.id}/edit`} className="btn-ghost btn-sm">
                      {s.reviewNote ? "Make changes" : "Keep writing"}
                    </Link>
                    <Link href={`/stories/${s.id}/preview`} className="btn-quiet btn-sm">
                      Preview
                    </Link>
                    <form action={deleteStoryAction} className="ml-auto">
                      <input type="hidden" name="id" value={s.id} />
                      <ConfirmButton message="Delete this draft? This can't be undone.">Delete</ConfirmButton>
                    </form>
                  </>
                )}
                {s.status === "in_review" && (
                  <>
                    <Link href={`/stories/${s.id}/preview`} className="btn-ghost btn-sm">
                      Preview
                    </Link>
                    <form action={withdrawStoryAction}>
                      <input type="hidden" name="id" value={s.id} />
                      <ConfirmButton message="Withdraw this story from review? You can edit it and send it again.">Withdraw to edit</ConfirmButton>
                    </form>
                  </>
                )}
                {s.status === "published" && s.slug && (
                  <Link href={`/blog/${s.slug}`} className="btn-ghost btn-sm">
                    View on the blog
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
