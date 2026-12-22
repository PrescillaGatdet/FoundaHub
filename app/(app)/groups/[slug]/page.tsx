import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock, Settings } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { UpgradeCallout } from "@/components/Tier";
import { MastermindCover } from "@/components/masterminds/Cover";
import { JoinButton, LeaveButton, PostComposer, PostTools, ReplyForm } from "@/components/masterminds/MastermindForms";
import { getGroupFeed, getGroupOverview, type GroupSummaryDTO } from "@/lib/data/groups";
import { shortAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const g = await getGroupOverview((await params).slug);
  return { title: g?.title ?? "Mastermind" };
}

export default async function GroupPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ checkout?: string }> }) {
  const { slug } = await params;
  const { checkout } = await searchParams;

  // Two calls on purpose: the overview is public, the feed is not. getGroupFeed
  // re-checks membership itself, because this page isn't the only way in.
  const group = await getGroupOverview(slug);
  if (!group) notFound();
  const posts = group.viewerIsMember ? await getGroupFeed(slug) : [];
  const runs = group.viewerRole === "owner" || group.viewerRole === "moderator";

  return (
    <div className="max-w-[760px] space-y-3">
      <Link href="/groups" className="text-sm font-medium text-muted hover:text-ink">
        ← All masterminds
      </Link>

      {checkout === "success" && (
        <p role="status" className="rounded-md bg-success-soft px-4 py-3 text-sm text-success">
          {group.viewerIsMember ? "Payment received. Welcome in." : "Payment received. You'll be let in as soon as Stripe confirms it, usually within a few seconds. Refresh in a moment."}
        </p>
      )}
      {group.status === "pending_review" && (
        <p className="rounded-md bg-warning-soft px-4 py-3 text-sm text-warning">Only you and the Founda team can see this page until it&apos;s approved.</p>
      )}

      <article className="card overflow-hidden">
        <MastermindCover image={group.coverImage} title={group.industry} className="h-40" />
        <div className="grid gap-5 p-5 sm:grid-cols-[1fr_220px] sm:p-6">
          <div className="min-w-0">
            <p className="text-xs text-muted">
              {group.industry} · {group.memberCount} of {group.memberLimit} members
              {group.joinMode === "request" ? " · By request" : ""}
            </p>
            <h1 className="mt-1 text-xl font-semibold leading-snug tracking-tight text-ink">{group.title}</h1>
            <p className="mt-3 whitespace-pre-line text-[15px] leading-relaxed text-ink">{group.description}</p>
            <Link href={`/people/${group.owner.slug}`} className="mt-4 flex items-center gap-2.5">
              <Avatar name={group.owner.name} image={group.owner.image} color={group.owner.color} size={36} />
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-ink hover:underline">{group.owner.name}</span>
                <span className="block truncate text-xs text-muted">Organiser{group.owner.headline ? ` · ${group.owner.headline}` : ""}</span>
              </span>
            </Link>
          </div>
          <aside className="space-y-3 sm:border-l sm:border-line sm:pl-5">
            <div>
              <p className="text-lg font-semibold text-ink">{group.priceLabel}</p>
              {group.priceCents > 0 && (
                <p className="text-xs text-muted">{group.billingPeriod === "monthly" ? "Billed monthly. Leave any time." : "One payment, no renewals."}</p>
              )}
            </div>
            <Action group={group} />
            {runs && (
              <Link href={`/groups/${group.slug}/manage`} className="btn-ghost btn-sm w-full">
                <Settings className="h-3.5 w-3.5" aria-hidden />
                Manage
              </Link>
            )}
          </aside>
        </div>
      </article>

      {!group.viewerIsMember ? (
        <div className="card px-6 py-10 text-center">
          <Lock className="mx-auto h-5 w-5 text-subtle" aria-hidden />
          <p className="mt-2 font-semibold text-ink">Posts are for members</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-muted">Join to read the discussion and add your own.</p>
        </div>
      ) : (
        <>
          <PostComposer slug={group.slug} />
          {posts.length === 0 ? (
            <div className="card px-6 py-10 text-center text-sm text-muted">Nothing posted yet. Start the first thread.</div>
          ) : (
            posts.map((p) => (
              <article key={p.id} className="card p-4 sm:p-5">
                <header className="flex items-start gap-3">
                  <Avatar name={p.author.name} image={p.author.image} color={p.author.color} size={40} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/people/${p.author.slug}`} className="text-sm font-semibold text-ink hover:underline">
                      {p.author.name}
                    </Link>
                    <p className="text-xs text-subtle">
                      {shortAgo(p.createdAt)}
                      {p.isPinned && <span className="ml-2 font-semibold text-brand-text">Pinned</span>}
                    </p>
                  </div>
                  <PostTools slug={group.slug} postId={p.id} canDelete={p.viewerCanDelete} canPin={runs} pinned={p.isPinned} />
                </header>
                {p.title && <h2 className="mt-3 font-semibold text-ink">{p.title}</h2>}
                <p className="mt-1.5 whitespace-pre-line break-words text-[15px] leading-relaxed text-ink">{p.body}</p>
                <div className="mt-4 space-y-3 border-t border-line pt-3">
                  {p.comments.length > 0 && (
                    <ul className="space-y-2.5">
                      {p.comments.map((c) => (
                        <li key={c.id} className="flex gap-2.5">
                          <Avatar name={c.author.name} image={c.author.image} color={c.author.color} size={28} />
                          <div className="min-w-0 flex-1 rounded-lg bg-surface-2 px-3 py-2">
                            <p className="text-[13px]">
                              <span className="font-semibold text-ink">{c.author.name}</span>
                              <span className="ml-2 text-xs text-subtle">{shortAgo(c.createdAt)}</span>
                            </p>
                            <p className="mt-0.5 whitespace-pre-line break-words text-sm text-ink">{c.body}</p>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                  <ReplyForm slug={group.slug} postId={p.id} />
                </div>
              </article>
            ))
          )}
        </>
      )}
    </div>
  );
}

function Action({ group }: { group: GroupSummaryDTO }) {
  const s = group.viewerStatus;
  if (group.viewerRole === "owner") return <p className="text-sm text-muted">You run this mastermind.</p>;
  if (group.status !== "active") return null;
  if (group.viewerIsMember)
    return (
      <div className="space-y-1">
        <p className="text-sm font-medium text-success">You&apos;re a member</p>
        <LeaveButton slug={group.slug} paidMonthly={group.priceCents > 0 && group.billingPeriod === "monthly"} />
      </div>
    );
  if (!group.viewerMeetsTier) return <UpgradeCallout compact needs={group.minTier} />;
  if (s === "past_due") return <p className="text-sm text-danger">Your last payment didn&apos;t go through. Update your card from the email Stripe sent you to get back in.</p>;
  if (s === "requested") return <p className="text-sm text-muted">Request sent. You&apos;ll hear back when the organiser answers.</p>;
  if (s === "declined") return <p className="text-sm text-muted">This one isn&apos;t a fit right now.</p>;
  if (s === "approved") return <JoinButton slug={group.slug} label={`Pay ${group.priceLabel} and join`} requestMode={false} />;
  if (group.isFull) return <p className="text-sm text-muted">This mastermind is full.</p>;
  if (group.joinMode === "request") return <JoinButton slug={group.slug} label="Ask to join" requestMode />;
  return <JoinButton slug={group.slug} label={group.priceCents > 0 ? `Join for ${group.priceLabel}` : "Join"} requestMode={false} />;
}
