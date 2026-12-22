import Link from "next/link";
import { notFound } from "next/navigation";
import { withdrawStoryAction } from "@/app/blog-actions";
import { StatusChip } from "@/components/blog/PostBits";
import { ConfirmButton } from "@/components/blog/StoryActions";
import { StoryEditor } from "@/components/blog/StoryEditor";
import { requireUser } from "@/lib/data/auth";
import { getStoryForAuthor, listAllTags } from "@/lib/data/blog";

export const metadata = { title: "Edit story" };

export default async function EditStoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const [{ id }, { saved }] = await Promise.all([params, searchParams]);
  const [me, story, tags] = await Promise.all([requireUser(), getStoryForAuthor(id), listAllTags()]);
  if (!story) notFound();

  return (
    <div className="max-w-[860px] space-y-4">
      <header>
        <Link href={me.isStaff && !story.isOwn ? "/admin/blog" : "/stories"} className="text-sm font-medium text-muted hover:text-ink">
          {me.isStaff && !story.isOwn ? "Admin · Blog" : "My stories"}
        </Link>
        <div className="mt-1 flex flex-wrap items-center gap-3">
          <h1 className="text-xl font-semibold tracking-tight text-ink">{story.canEdit ? "Edit story" : story.title}</h1>
          <StatusChip status={story.status} />
          <Link href={story.status === "published" && story.slug ? `/blog/${story.slug}` : `/stories/${story.id}/preview`} className="link ml-auto text-sm">
            {story.status === "published" ? "View on the blog" : "Preview"}
          </Link>
        </div>
        {!story.isOwn && <p className="mt-1 text-sm text-muted">By {story.author.name}</p>}
      </header>

      {saved === "1" && (
        <p role="status" className="rounded-md bg-success-soft px-4 py-3 text-sm text-success">
          Draft saved. Keep going, or come back to it any time from My stories.
        </p>
      )}

      {story.status === "draft" && story.reviewNote && (
        <div className="rounded-lg border border-line bg-surface-2 px-5 py-4">
          <p className="text-sm font-semibold text-ink">Notes from the Founda team</p>
          <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-muted">{story.reviewNote}</p>
        </div>
      )}

      {story.canEdit ? (
        <StoryEditor
          values={{
            id: story.id,
            title: story.title,
            excerpt: story.excerpt,
            body: story.body,
            coverImage: story.coverImage,
            tagIds: story.tags.map((t) => t.id),
            status: story.status,
          }}
          tags={tags}
          staff={me.isStaff}
        />
      ) : (
        <div className="card p-6">
          {story.status === "in_review" ? (
            <>
              <p className="font-semibold text-ink">This story is with the Founda team</p>
              <p className="mt-1 text-sm text-muted">
                It can&apos;t be changed while it&apos;s in review. Withdraw it to make edits, then send it again.
              </p>
              <form action={withdrawStoryAction} className="mt-4">
                <input type="hidden" name="id" value={story.id} />
                <ConfirmButton className="btn-ghost btn-sm" message="Withdraw this story from review? You can edit it and send it again.">
                  Withdraw to edit
                </ConfirmButton>
              </form>
            </>
          ) : (
            <>
              <p className="font-semibold text-ink">This story is published</p>
              <p className="mt-1 text-sm text-muted">To change a published story, write to the Founda team and we&apos;ll update it for you.</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
