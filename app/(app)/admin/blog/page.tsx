import Link from "next/link";
import { PenLine } from "lucide-react";
import { StatusChip, formatShortDate } from "@/components/blog/PostBits";
import { PublishButton, SendBackForm, UnpublishButton } from "@/components/blog/StoryActions";
import { Avatar } from "@/components/Avatar";
import { getReviewQueue, type StoryDTO } from "@/lib/data/blog";

export const metadata = { title: "Blog · Admin" };

export default async function AdminBlogPage() {
  const { inReview, drafts, published } = await getReviewQueue();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted">
          {inReview.length === 0 ? "Nothing waiting for review." : `${inReview.length} ${inReview.length === 1 ? "story" : "stories"} waiting for review.`}
        </p>
        <Link href="/admin/blog/new" className="btn-primary btn-sm">
          <PenLine className="h-3.5 w-3.5" aria-hidden />
          New post
        </Link>
      </div>

      <Section title="Waiting for review" empty="When members send a story, it shows up here.">
        {inReview.map((s) => (
          <Row key={s.id} story={s} meta={s.submittedAt ? `Sent ${formatShortDate(s.submittedAt)}` : ""}>
            <Link href={`/stories/${s.id}/preview`} className="btn-ghost btn-sm">
              Preview
            </Link>
            <PublishButton id={s.id} />
            <SendBackForm id={s.id} />
          </Row>
        ))}
      </Section>

      {drafts.length > 0 && (
        <Section title="Team drafts">
          {drafts.map((s) => (
            <Row key={s.id} story={s} meta={`Started ${formatShortDate(s.createdAt)}`}>
              <Link href={`/stories/${s.id}/edit`} className="btn-ghost btn-sm">
                Edit
              </Link>
              <Link href={`/stories/${s.id}/preview`} className="btn-quiet btn-sm">
                Preview
              </Link>
              <PublishButton id={s.id} />
            </Row>
          ))}
        </Section>
      )}

      <Section title="Published" empty="No published posts yet.">
        {published.map((s) => (
          <Row
            key={s.id}
            story={s}
            meta={`${s.publishedAt ? formatShortDate(s.publishedAt) : ""} · ${s.viewCount.toLocaleString("en-US")} reads`}
          >
            {s.slug && (
              <Link href={`/blog/${s.slug}`} className="btn-ghost btn-sm">
                View
              </Link>
            )}
            <Link href={`/stories/${s.id}/edit`} className="btn-quiet btn-sm">
              Edit
            </Link>
            <UnpublishButton id={s.id} />
          </Row>
        ))}
      </Section>
    </div>
  );
}

function Section({ title, empty, children }: { title: string; empty?: string; children: React.ReactNode[] }) {
  return (
    <section aria-label={title}>
      <h2 className="section-title">{title}</h2>
      {children.length === 0 ? (
        <p className="card mt-3 px-5 py-6 text-sm text-muted">{empty}</p>
      ) : (
        <ul className="card mt-3 divide-y divide-line">{children}</ul>
      )}
    </section>
  );
}

function Row({ story, meta, children }: { story: StoryDTO; meta: string; children: React.ReactNode }) {
  return (
    <li className="px-5 py-4">
      <div className="flex flex-wrap items-start gap-3">
        <Avatar name={story.author.name} image={story.author.image} color={story.author.color} size={32} />
        <div className="min-w-0 flex-1">
          <p className="font-semibold leading-snug text-ink">{story.title}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted">
            <span>{story.author.name}</span>
            <span aria-hidden>·</span>
            <span>{meta}</span>
            <span aria-hidden>·</span>
            <span>{story.readingMinutes} min read</span>
          </p>
        </div>
        <StatusChip status={story.status} />
      </div>
      <div className="mt-3 flex flex-wrap items-start gap-2 pl-11">{children}</div>
    </li>
  );
}
