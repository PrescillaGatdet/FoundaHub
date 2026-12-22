import Link from "next/link";
import { notFound } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { MastermindForm, PayoutSetup, RequestButtons } from "@/components/masterminds/MastermindForms";
import { Forbidden } from "@/lib/data/auth";
import { INDUSTRIES, getManageView, type ManageDTO } from "@/lib/data/groups";
import { billingMode } from "@/lib/billing";
import { shortAgo } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Manage mastermind" };

const MEMBER_STATUS: Record<string, string> = { approved: "Approved, not paid yet", past_due: "Payment failed" };

export default async function ManagePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ submitted?: string }> }) {
  const { slug } = await params;
  const { submitted } = await searchParams;
  let view: ManageDTO;
  try {
    view = await getManageView(slug);
  } catch (e) {
    if (e instanceof Forbidden) notFound();
    throw e;
  }
  const g = view.group;

  return (
    <div className="max-w-[720px] space-y-3">
      <Link href={`/groups/${g.slug}`} className="text-sm font-medium text-muted hover:text-ink">
        ← {g.title}
      </Link>
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Manage mastermind</h1>
        <p className="mt-1 text-sm text-muted">
          {g.priceLabel} · {g.memberCount} of {g.memberLimit} members
        </p>
      </header>

      {submitted && <p className="rounded-md bg-success-soft px-4 py-3 text-sm text-success">Submitted. The Founda team will review it and you&apos;ll get a notification when it&apos;s live.</p>}
      {g.status === "pending_review" && !submitted && <p className="rounded-md bg-warning-soft px-4 py-3 text-sm text-warning">Waiting for review by the Founda team.</p>}
      {g.status === "declined" && (
        <div className="rounded-md bg-surface-3 px-4 py-3 text-sm text-ink">
          <p className="font-semibold">Not approved this time.</p>
          {view.reviewNote && <p className="mt-1 text-muted">{view.reviewNote}</p>}
        </div>
      )}

      {g.status === "active" && (
        <section className="card" aria-labelledby="requests">
          <h2 id="requests" className="section-title border-b border-line px-5 py-3">
            Join requests {view.requests.length > 0 && <span className="text-muted">({view.requests.length})</span>}
          </h2>
          {view.requests.length === 0 ? (
            <p className="px-5 py-4 text-sm text-muted">{g.joinMode === "request" ? "No requests waiting." : "Anyone can join this mastermind directly, so there are no requests."}</p>
          ) : (
            <ul className="divide-y divide-line">
              {view.requests.map((r) => (
                <li key={r.member.slug} className="space-y-2.5 px-5 py-4">
                  <div className="flex items-center gap-3">
                    <Avatar name={r.member.name} image={r.member.image} color={r.member.color} size={40} />
                    <div className="min-w-0 flex-1">
                      <Link href={`/people/${r.member.slug}`} className="text-sm font-semibold text-ink hover:underline">
                        {r.member.name}
                      </Link>
                      <p className="truncate text-xs text-muted">{r.member.headline}</p>
                    </div>
                    <span className="text-xs text-subtle">{shortAgo(r.at)}</span>
                  </div>
                  {r.note && <p className="whitespace-pre-line rounded-md bg-surface-2 px-3 py-2 text-sm text-ink">{r.note}</p>}
                  <RequestButtons slug={g.slug} member={r.member.slug} />
                  {g.priceCents > 0 && <p className="text-xs text-subtle">Approving lets them pay and join. They aren&apos;t charged until they do.</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section className="card" aria-labelledby="members">
        <h2 id="members" className="section-title border-b border-line px-5 py-3">
          Members
        </h2>
        <ul className="divide-y divide-line">
          {view.members.map((m) => (
            <li key={m.member.slug} className="flex items-center gap-3 px-5 py-3">
              <Avatar name={m.member.name} image={m.member.image} color={m.member.color} size={32} />
              <Link href={`/people/${m.member.slug}`} className="min-w-0 flex-1 truncate text-sm font-medium text-ink hover:underline">
                {m.member.name}
              </Link>
              <span className="text-xs text-muted">{m.role === "owner" ? "Organiser" : (MEMBER_STATUS[m.status] ?? `Joined ${shortAgo(m.joinedAt)}`)}</span>
            </li>
          ))}
        </ul>
      </section>

      {g.priceCents > 0 && (
        <section className="card p-5" aria-labelledby="payouts">
          <h2 id="payouts" className="section-title mb-2">
            Payouts
          </h2>
          <PayoutSetup ready={view.payoutsReady} onStripe={billingMode() === "stripe"} />
        </section>
      )}

      <section className="card p-5 sm:p-6" aria-labelledby="edit">
        <h2 id="edit" className="section-title mb-4">
          Details
        </h2>
        <MastermindForm
          industries={INDUSTRIES}
          payoutsReady={view.payoutsReady}
          defaults={{
            slug: g.slug,
            title: g.title,
            description: g.description,
            industry: g.industry,
            joinMode: g.joinMode,
            memberLimit: g.memberLimit,
            coverImage: g.coverImage,
            priceLabel: g.priceLabel,
          }}
        />
      </section>
    </div>
  );
}
