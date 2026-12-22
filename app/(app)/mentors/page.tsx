import Link from "next/link";
import { CalendarCheck, Search } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { RatingSummary } from "@/components/mentors/Stars";
import { getAdvisors, getExpertiseTags, getMyAllowance, getMentorBookings, type AllowanceDTO } from "@/lib/data/advisors";
import { TIERS } from "@/lib/membership/tiers";

export const dynamic = "force-dynamic";
export const metadata = { title: "Mentorship" };

const PRICES = [
  ["all", "All sessions"],
  ["free", "Free sessions"],
  ["paid", "Paid sessions"],
] as const;

type Params = Record<"price" | "expertise" | "q", string | string[] | undefined>;

export default async function MentorsPage({ searchParams }: { searchParams: Promise<Params> }) {
  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const price = PRICES.find(([v]) => v === one(raw.price))?.[0] ?? "all";
  const expertise = one(raw.expertise);
  const q = one(raw.q).slice(0, 80);

  const [mentors, tags, allowance, mentoring] = await Promise.all([
    getAdvisors({ price, expertiseSlug: expertise || undefined, q }),
    getExpertiseTags(),
    getMyAllowance(),
    getMentorBookings(),
  ]);
  const pendingRequests = mentoring.bookings.filter((b) => b.state === "requested").length;

  const href = (next: Partial<Record<"price" | "expertise" | "q", string>>) => {
    const merged = { price: price === "all" ? "" : price, expertise, q, ...next };
    const p = new URLSearchParams(Object.entries(merged).filter(([, v]) => v));
    const qs = p.toString();
    return qs ? `/mentors?${qs}` : "/mentors";
  };

  return (
    <div className="max-w-[1040px] space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">Mentorship</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Book time with founders and operators who have done the thing you&apos;re about to do. Ask for a session, they confirm, and
            you meet on a call.
          </p>
        </div>
        <Link href={mentoring.isMentor && pendingRequests > 0 ? "/bookings?view=mentoring" : "/bookings"} className="btn-ghost btn-sm">
          <CalendarCheck className="h-4 w-4" aria-hidden />
          Your sessions
          {pendingRequests > 0 && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] text-on-brand">
              {pendingRequests}
            </span>
          )}
        </Link>
      </header>

      {allowance && <AllowanceBar allowance={allowance} />}

      <div className="card space-y-3 p-4">
        <form action="/mentors" role="search" className="relative">
          {price !== "all" && <input type="hidden" name="price" value={price} />}
          {expertise && <input type="hidden" name="expertise" value={expertise} />}
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" aria-hidden />
          <label htmlFor="mentor-q" className="sr-only">
            Search mentors
          </label>
          <input
            id="mentor-q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Search by name, company or topic"
            className="input pl-9"
          />
        </form>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-subtle">Expertise</span>
          {tags.map((t) => {
            const active = t.slug === expertise;
            return (
              <Link
                key={t.slug}
                href={href({ expertise: active ? "" : t.slug })}
                aria-current={active ? "true" : undefined}
                className={`chip h-7 px-2.5 ${active ? "bg-brand-soft text-brand-text" : "hover:text-ink"}`}
              >
                {t.name}
              </Link>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-xs font-semibold text-subtle">Price</span>
          {PRICES.map(([value, label]) => {
            const active = value === price;
            return (
              <Link
                key={value}
                href={href({ price: value === "all" ? "" : value })}
                aria-current={active ? "true" : undefined}
                className={`chip h-7 px-2.5 ${active ? "bg-brand-soft text-brand-text" : "hover:text-ink"}`}
              >
                {label}
              </Link>
            );
          })}
        </div>
      </div>

      {mentors.length === 0 ? (
        <div className="card px-6 py-12 text-center">
          <p className="font-semibold text-ink">No mentors match</p>
          <p className="mt-1 text-sm text-muted">
            Try a different topic, or{" "}
            <Link href="/mentors" className="link">
              see everyone
            </Link>
            .
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {mentors.map((m) => (
            <li key={m.slug} className="card flex flex-col p-5">
              <div className="flex items-start gap-3.5">
                <Avatar name={m.user.name} image={m.user.image} color={m.user.color} size={52} />
                <div className="min-w-0 flex-1">
                  <Link href={`/mentors/${m.slug}`} className="font-semibold text-ink hover:underline">
                    {m.user.name}
                  </Link>
                  <p className="text-sm leading-snug text-muted">{m.headline}</p>
                  <p className="mt-1.5 text-xs">
                    <RatingSummary ratingAvg={m.ratingAvg} reviewCount={m.reviewCount} />
                  </p>
                </div>
              </div>

              <p className="mt-3 line-clamp-3 flex-1 text-sm leading-relaxed text-muted">{m.bio}</p>

              {m.expertise.length > 0 && (
                <ul className="mt-3 flex flex-wrap gap-1.5">
                  {m.expertise.map((t) => (
                    <li key={t.slug} className="chip">
                      {t.name}
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
                <div className="flex flex-wrap gap-1.5">
                  {m.hasFreeOffering && <span className="chip bg-success-soft text-success">Free session</span>}
                  {m.hasPaidOffering && <span className="chip">Paid</span>}
                  {!m.isAcceptingBookings && <span className="chip">Not taking bookings</span>}
                </div>
                <Link href={`/mentors/${m.slug}`} className="btn-secondary btn-sm shrink-0">
                  View times
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function AllowanceBar({ allowance: a }: { allowance: AllowanceDTO }) {
  if (a.limit === 0) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand/30 bg-brand-soft px-5 py-3">
        <p className="text-sm text-ink">
          Free mentor sessions come with {TIERS.access.name} (1 a month) and {TIERS.pro.name} (4 a month). You&apos;re on{" "}
          {a.tierName}.
        </p>
        <Link href="/pricing#access" className="btn-primary btn-sm">
          See plans
        </Link>
      </div>
    );
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-surface px-5 py-3">
      <p className="text-sm text-ink">
        {a.remaining === null ? (
          <>Your {a.tierName} plan includes unlimited free sessions.</>
        ) : (
          <>
            <span className="font-semibold">
              {a.remaining} of {a.limit} free {a.limit === 1 ? "session" : "sessions"} left this month
            </span>{" "}
            <span className="text-muted">on {a.tierName}. Your allowance resets on the 1st.</span>
          </>
        )}
      </p>
      {a.remaining === 0 && a.upgradeTo && (
        <Link href={`/pricing#${a.upgradeTo}`} className="btn-secondary btn-sm">
          {TIERS[a.upgradeTo].name} includes {TIERS[a.upgradeTo].limits.freeSessionsPerMonth}
        </Link>
      )}
    </div>
  );
}
