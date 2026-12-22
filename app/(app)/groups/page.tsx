import Link from "next/link";
import { Plus } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { MastermindCover, MastermindThumb } from "@/components/masterminds/Cover";
import { getGroups, getMyGroups, type GroupSummaryDTO } from "@/lib/data/groups";

export const dynamic = "force-dynamic";
export const metadata = { title: "Private Masterminds" };

const STATUS: Record<string, string> = {
  requested: "Request sent",
  approved: "Approved · complete payment",
  past_due: "Payment failed",
};

export default async function GroupsPage() {
  const [groups, mine] = await Promise.all([getGroups(), getMyGroups()]);
  const mineSlugs = new Set(mine.map((g) => g.slug));
  const others = groups.filter((g) => !mineSlugs.has(g.slug));

  return (
    <div className="max-w-[1000px] space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">Private Masterminds</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Small groups run by founders who have done the work. Each organiser sets the price and who joins, and what&apos;s said inside stays inside.
          </p>
        </div>
        <Link href="/groups/new" className="btn-primary">
          <Plus className="h-4 w-4" aria-hidden />
          Start a mastermind
        </Link>
      </header>

      {mine.length > 0 && (
        <section aria-labelledby="yours" className="card divide-y divide-line">
          <h2 id="yours" className="section-title px-4 py-3">
            Yours
          </h2>
          {mine.map((g) => (
            <Link key={g.slug} href={g.viewerRole === "owner" ? `/groups/${g.slug}/manage` : `/groups/${g.slug}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
              <MastermindThumb image={g.coverImage} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink">{g.title}</span>
                <span className="block text-xs text-muted">
                  {g.viewerRole === "owner" ? "You run this" : "Member"} · {g.memberCount} of {g.memberLimit} members
                </span>
              </span>
              {g.viewerRole === "owner" && g.status === "pending_review" && <span className="chip bg-warning-soft text-warning">In review</span>}
              {g.viewerRole === "owner" && g.status === "declined" && <span className="chip">Not approved</span>}
              {g.viewerStatus && STATUS[g.viewerStatus] && <span className="chip">{STATUS[g.viewerStatus]}</span>}
            </Link>
          ))}
        </section>
      )}

      {others.length === 0 ? (
        <div className="card px-6 py-14 text-center">
          <p className="font-semibold text-ink">No other masterminds open right now</p>
          <p className="mt-1 text-sm text-muted">Have something to teach? Start one and set your own price.</p>
        </div>
      ) : (
        <section aria-label="Open masterminds" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {others.map((g) => (
            <GroupCard key={g.slug} g={g} />
          ))}
        </section>
      )}
    </div>
  );
}

function GroupCard({ g }: { g: GroupSummaryDTO }) {
  return (
    <Link href={`/groups/${g.slug}`} className="card group flex flex-col overflow-hidden transition-colors hover:border-line-strong">
      <MastermindCover image={g.coverImage} title={g.industry} className="h-28" />
      <div className="flex flex-1 flex-col p-4">
        <div className="flex items-center gap-2 text-xs text-muted">
          <span>{g.industry}</span>
          {g.joinMode === "request" && (
            <>
              <span aria-hidden>·</span>
              <span>By request</span>
            </>
          )}
        </div>
        <h2 className="mt-1 font-semibold leading-snug text-ink group-hover:underline">{g.title}</h2>
        <p className="mt-1 line-clamp-3 flex-1 text-sm text-muted">{g.description}</p>
        <div className="mt-3 flex items-center gap-2 text-xs text-muted">
          <Avatar name={g.owner.name} image={g.owner.image} color={g.owner.color} size={22} />
          <span className="truncate">
            Run by <span className="font-medium text-ink">{g.owner.name}</span>
          </span>
        </div>
        <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-sm">
          <span className="font-semibold text-ink">{g.priceLabel}</span>
          <span className="text-xs text-muted">{g.isFull ? "Full" : `${g.memberLimit - g.memberCount} spots left`}</span>
        </div>
      </div>
    </Link>
  );
}
