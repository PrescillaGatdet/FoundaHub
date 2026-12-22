import Link from "next/link";
import { Avatar } from "@/components/Avatar";
import { MastermindThumb } from "@/components/masterminds/Cover";
import { ReviewForm } from "@/components/masterminds/MastermindForms";
import { getReviewQueue, type ReviewItemDTO } from "@/lib/data/groups";
import { shortAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

const STATUS: Record<string, string> = { active: "Live", declined: "Declined", suspended: "Suspended" };

export default async function AdminMastermindsPage() {
  const { pending, recent } = await getReviewQueue();
  return (
    <div className="space-y-4">
      <section aria-labelledby="pending" className="space-y-3">
        <h2 id="pending" className="section-title">
          Waiting for review {pending.length > 0 && <span className="text-muted">({pending.length})</span>}
        </h2>
        {pending.length === 0 ? (
          <p className="card px-5 py-6 text-sm text-muted">Nothing waiting. New masterminds show up here.</p>
        ) : (
          pending.map((g) => <Item key={g.id} g={g} expanded />)
        )}
      </section>

      <section aria-labelledby="recent" className="space-y-3">
        <h2 id="recent" className="section-title">
          Reviewed
        </h2>
        <div className="card divide-y divide-line">
          {recent.map((g) => (
            <Item key={g.id} g={g} />
          ))}
        </div>
      </section>
    </div>
  );
}

function Item({ g, expanded = false }: { g: ReviewItemDTO; expanded?: boolean }) {
  return (
    <article className={expanded ? "card space-y-3 p-5" : "space-y-2 px-5 py-4"}>
      <div className="flex items-start gap-3">
        <MastermindThumb image={g.coverImage} />
        <div className="min-w-0 flex-1">
          <Link href={`/groups/${g.slug}`} className="font-semibold text-ink hover:underline">
            {g.title}
          </Link>
          <p className="text-xs text-muted">
            {g.industry} · {g.priceLabel} · {g.joinMode === "request" ? "By request" : "Open"} · up to {g.memberLimit} · submitted {shortAgo(g.createdAt)}
            {!expanded && STATUS[g.status] ? ` · ${STATUS[g.status]}` : ""}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2 text-sm text-muted">
        <Avatar name={g.owner.name} image={g.owner.image} color={g.owner.color} size={24} />
        <Link href={`/people/${g.owner.slug}`} className="font-medium text-ink hover:underline">
          {g.owner.name}
        </Link>
        <span className="truncate">{g.owner.headline}</span>
      </div>
      {expanded && <p className="whitespace-pre-line text-sm leading-relaxed text-ink">{g.description}</p>}
      {expanded && g.priceCents > 0 && (
        <p className={`text-xs ${g.payoutsReady ? "text-success" : "text-warning"}`}>
          {g.payoutsReady ? "Organiser's payouts are set up." : "Organiser hasn't finished payout setup; members can't pay until they do."}
        </p>
      )}
      {g.reviewNote && !expanded && <p className="text-xs text-muted">Note: {g.reviewNote}</p>}
      <ReviewForm id={g.id} status={g.status} feePercent={g.feePercent} />
    </article>
  );
}
