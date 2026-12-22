import Link from "next/link";
import { Briefcase, Clock, Globe2, MapPin, Search } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { IntroButton, ListingForm } from "@/components/cofounders/CofounderForms";
import { respondToIntroAction } from "@/app/cofounder-actions";
import {
  AREA_LABEL,
  COMMITMENTS,
  COMMITMENT_LABEL,
  EQUITY,
  EQUITY_LABEL,
  SKILL_AREAS,
  STAGES,
  STAGE_LABEL,
  browseCofounders,
  getMyIntros,
  getMyListing,
  type CandidateDTO,
} from "@/lib/data/cofounders";
import { shortAgo } from "@/lib/format";

export const metadata = { title: "Co-founder Matching" };

type Params = Record<"tab" | "seeking" | "commitment" | "stage" | "q", string | string[] | undefined>;
const TABS = [
  ["browse", "Browse"],
  ["intros", "Intros"],
  ["listing", "My listing"],
] as const;

export default async function CofoundersPage({ searchParams }: { searchParams: Promise<Params> }) {
  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const tab = (["browse", "intros", "listing"] as const).find((t) => t === one(raw.tab)) ?? "browse";
  const filters = { seeking: one(raw.seeking), commitment: one(raw.commitment), stage: one(raw.stage), q: one(raw.q).slice(0, 80) };

  const [{ listing, canList }, intros] = await Promise.all([getMyListing(), getMyIntros()]);
  const pendingForMe = intros.filter((i) => i.direction === "received" && i.status === "pending").length;

  return (
    <div className="max-w-[960px] space-y-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Co-founder Matching</h1>
        <p className="mt-1 text-sm text-muted">
          Find someone to build with. Listings are opt-in, and email addresses are only shared when both people agree to an intro.
        </p>
      </header>

      <nav aria-label="Co-founder sections" className="flex gap-1 border-b border-line">
        {TABS.map(([t, label]) => (
          <Link
            key={t}
            href={t === "browse" ? "/cofounders" : `/cofounders?tab=${t}`}
            aria-current={t === tab ? "page" : undefined}
            className={`-mb-px flex items-center gap-2 border-b-2 px-3 pb-2.5 pt-1 text-sm font-semibold ${
              t === tab ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink"
            }`}
          >
            {label}
            {t === "intros" && pendingForMe > 0 && (
              <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] text-on-brand">{pendingForMe}</span>
            )}
          </Link>
        ))}
      </nav>

      {tab === "browse" && <Browse filters={filters} hasListing={!!listing?.isActive} canList={canList} />}
      {tab === "intros" && <Intros intros={intros} />}
      {tab === "listing" && (
        <section className="card p-5 sm:p-6">
          {canList ? (
            <>
              <h2 className="section-title">{listing ? "Your listing" : "Create your listing"}</h2>
              <p className="mb-5 mt-0.5 text-sm text-muted">Only members can see listings. Your email stays private until you accept an intro.</p>
              <ListingForm
                values={
                  listing
                    ? { ...listing, skills: listing.skills.join(", "), industries: listing.industries.join(", "), location: listing.location ?? "" }
                    : null
                }
                options={{
                  areas: SKILL_AREAS.map((a) => [a, AREA_LABEL[a]] as const),
                  stages: STAGES.map((a) => [a, STAGE_LABEL[a]] as const),
                  commitments: COMMITMENTS.map((a) => [a, COMMITMENT_LABEL[a]] as const),
                  equity: EQUITY.map((a) => [a, EQUITY_LABEL[a]] as const),
                }}
              />
            </>
          ) : (
            <p className="text-sm text-muted">Co-founder listings are for founders and operators. You can still browse and follow people.</p>
          )}
        </section>
      )}
    </div>
  );
}

async function Browse({ filters, hasListing, canList }: { filters: Record<string, string>; hasListing: boolean; canList: boolean }) {
  const people = await browseCofounders(filters);
  const chip = (key: string, value: string, label: string) => {
    const active = filters[key] === value;
    const p = new URLSearchParams(Object.entries({ ...filters, [key]: active ? "" : value }).filter(([, v]) => v));
    const qs = p.toString();
    return (
      <Link key={value} href={qs ? `/cofounders?${qs}` : "/cofounders"} aria-current={active ? "true" : undefined} className={`chip h-7 px-2.5 ${active ? "bg-brand-soft text-brand-text" : "hover:text-ink"}`}>
        {label}
      </Link>
    );
  };

  return (
    <div className="space-y-4">
      {canList && !hasListing && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand/30 bg-brand-soft px-5 py-3">
          <p className="text-sm text-ink">Publish your own listing to request intros. It takes a couple of minutes.</p>
          <Link href="/cofounders?tab=listing" className="btn-primary btn-sm">
            Create listing
          </Link>
        </div>
      )}

      <div className="card space-y-3 p-4">
        <form action="/cofounders" role="search" className="relative">
          {Object.entries(filters).map(([k, v]) => k !== "q" && v && <input key={k} type="hidden" name={k} value={v} />)}
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" aria-hidden />
          <label htmlFor="cf-q" className="sr-only">
            Search listings
          </label>
          <input id="cf-q" name="q" type="search" defaultValue={filters.q} placeholder="Search skills, industries or ideas" className="input pl-9" />
        </form>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-subtle">Looking for</span>
          {SKILL_AREAS.map((a) => chip("seeking", a, AREA_LABEL[a]))}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-subtle">Commitment</span>
          {COMMITMENTS.map((a) => chip("commitment", a, COMMITMENT_LABEL[a]))}
          <span className="ml-3 mr-1 text-xs font-semibold text-subtle">Stage</span>
          {STAGES.map((a) => chip("stage", a, STAGE_LABEL[a]))}
        </div>
      </div>

      {people.length === 0 ? (
        <div className="card px-6 py-12 text-center">
          <p className="font-semibold text-ink">No listings match</p>
          <p className="mt-1 text-sm text-muted">Try fewer filters, or check back as more founders join.</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {people.map((c) => (
            <CandidateCard key={c.person.slug} c={c} canRequest={hasListing} />
          ))}
        </ul>
      )}
    </div>
  );
}

function CandidateCard({ c, canRequest }: { c: CandidateDTO; canRequest: boolean }) {
  const { person, listing, intro } = c;
  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-start gap-4">
        <Link href={`/people/${person.slug}`} className="rounded-full">
          <Avatar name={person.name} image={person.image} color={person.color} size={56} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={`/people/${person.slug}`} className="font-semibold text-ink hover:underline">
            {person.name}
          </Link>
          {person.headline && <p className="truncate text-sm text-muted">{person.headline}</p>}
          <p className="mt-2 text-[15px] font-medium leading-snug text-ink">{listing.headline}</p>
        </div>
        <div className="shrink-0">
          {intro.kind === "none" && (
            <IntroButton slug={person.slug} name={person.name} disabledReason={canRequest ? undefined : "Publish your listing first"} />
          )}
          {intro.kind === "sent" && <span className="chip h-8 px-3">{intro.status === "accepted" ? "Intro accepted" : "Intro requested"}</span>}
          {intro.kind === "received" && (
            <Link href="/cofounders?tab=intros" className="btn-secondary btn-sm">
              {intro.status === "pending" ? "They asked you" : "See intro"}
            </Link>
          )}
        </div>
      </div>

      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        <div className="flex gap-2">
          <dt className="text-muted">Brings</dt>
          <dd className="font-medium text-ink">{AREA_LABEL[listing.bring]}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-muted">Looking for</dt>
          <dd className="font-medium text-ink">{AREA_LABEL[listing.seeking]}</dd>
        </div>
      </dl>
      <p className="mt-3 line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-muted">{listing.about}</p>

      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted">
        <li className="flex items-center gap-1.5">
          <Briefcase className="h-3.5 w-3.5 text-subtle" aria-hidden />
          {STAGE_LABEL[listing.stage]}
        </li>
        <li className="flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5 text-subtle" aria-hidden />
          {COMMITMENT_LABEL[listing.commitment]} · {EQUITY_LABEL[listing.equity]}
        </li>
        {person.location && (
          <li className="flex items-center gap-1.5">
            <MapPin className="h-3.5 w-3.5 text-subtle" aria-hidden />
            {person.location}
          </li>
        )}
        {listing.remoteOk && (
          <li className="flex items-center gap-1.5">
            <Globe2 className="h-3.5 w-3.5 text-subtle" aria-hidden />
            Open to remote
          </li>
        )}
      </ul>
      {listing.skills.length + listing.industries.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {[...listing.skills, ...listing.industries].slice(0, 10).map((s) => (
            <li key={s} className="chip">
              {s}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}

function Intros({ intros }: { intros: Awaited<ReturnType<typeof getMyIntros>> }) {
  if (intros.length === 0) {
    return (
      <div className="card px-6 py-12 text-center">
        <p className="font-semibold text-ink">No intros yet</p>
        <p className="mt-1 text-sm text-muted">Requests you send and receive will appear here.</p>
      </div>
    );
  }
  return (
    <ul className="space-y-3">
      {intros.map((i) => (
        <li key={i.id} className="card p-5">
          <div className="flex flex-wrap items-start gap-3">
            <Avatar name={i.person.name} image={i.person.image} color={i.person.color} size={44} />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted">
                {i.direction === "received" ? (
                  <>
                    <Link href={`/people/${i.person.slug}`} className="font-semibold text-ink hover:underline">
                      {i.person.name}
                    </Link>{" "}
                    asked you for an intro
                  </>
                ) : (
                  <>
                    You asked{" "}
                    <Link href={`/people/${i.person.slug}`} className="font-semibold text-ink hover:underline">
                      {i.person.name}
                    </Link>{" "}
                    for an intro
                  </>
                )}{" "}
                · {shortAgo(i.createdAt)}
              </p>
              <p className="mt-2 whitespace-pre-line rounded-md bg-surface-2 px-3 py-2.5 text-sm text-ink">{i.message}</p>

              {i.status === "accepted" && i.email && (
                <p className="mt-3 text-sm text-ink">
                  <span className="font-semibold text-success">Accepted.</span> Reach {i.person.name.split(" ")[0]} at{" "}
                  <a href={`mailto:${i.email}`} className="link">
                    {i.email}
                  </a>
                </p>
              )}
              {i.direction === "sent" && i.status === "pending" && <p className="mt-3 text-xs text-subtle">Waiting for a reply.</p>}
              {i.direction === "received" && i.status === "declined" && <p className="mt-3 text-xs text-subtle">You declined this request.</p>}
              {i.direction === "received" && i.status === "pending" && (
                <form action={respondToIntroAction} className="mt-3 flex gap-2">
                  <input type="hidden" name="id" value={i.id} />
                  <button type="submit" name="accept" value="yes" className="btn-primary btn-sm">
                    Accept and share emails
                  </button>
                  <button type="submit" name="accept" value="no" className="btn-ghost btn-sm">
                    Decline
                  </button>
                </form>
              )}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
