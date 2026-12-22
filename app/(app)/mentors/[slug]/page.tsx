import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Briefcase, Building2, CalendarClock, Clock, Globe2 } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { TierBadge, UpgradeCallout } from "@/components/Tier";
import { BookingForm, type SlotDay } from "@/components/mentors/BookingForm";
import { RatingSummary, Stars } from "@/components/mentors/Stars";
import { getAdvisor, type AdvisorDetailDTO, type OfferingDTO } from "@/lib/data/advisors";
import { requireUser } from "@/lib/data/auth";
import { TIERS, tierAtLeast, type TierId } from "@/lib/membership/tiers";
import type { ReactNode } from "react";
import { dayKey, safeTimeZone } from "@/lib/time";
import { formatEventDate, timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const a = await getAdvisor(slug);
  return { title: a ? `${a.user.name} · Mentorship` : "Mentorship" };
}

const zoneName = (tz: string, date = new Date()) =>
  new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "long" }).formatToParts(date).find((p) => p.type === "timeZoneName")?.value ??
  tz.replace(/_/g, " ");

const STATUS_LABEL: Record<string, string> = { requested: "Waiting for confirmation", confirmed: "Confirmed" };

export default async function MentorPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ offering?: string | string[] }>;
}) {
  const [{ slug }, sp, viewer] = await Promise.all([params, searchParams, requireUser()]);
  const advisor = await getAdvisor(slug);
  if (!advisor) notFound();

  const tz = safeTimeZone(viewer.timezone);
  const requested = Array.isArray(sp.offering) ? sp.offering[0] : sp.offering;
  const selected =
    advisor.offerings.find((o) => o.id === requested) ?? advisor.offerings.find((o) => o.isFree) ?? advisor.offerings[0] ?? null;
  const firstName = advisor.user.name.split(" ")[0];

  return (
    <div className="max-w-[1040px] space-y-4">
      <Link href="/mentors" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        All mentors
      </Link>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <section className="card p-5 sm:p-6" aria-labelledby="mentor-name">
            <div className="flex flex-wrap items-start gap-4">
              <Avatar name={advisor.user.name} image={advisor.user.image} color={advisor.user.color} size={80} />
              <div className="min-w-0 flex-1">
                <h1 id="mentor-name" className="text-2xl font-semibold tracking-tight text-ink">
                  {advisor.user.name}
                </h1>
                <p className="mt-0.5 text-[15px] text-ink">{advisor.headline}</p>
                <p className="mt-2 text-sm">
                  <RatingSummary ratingAvg={advisor.ratingAvg} reviewCount={advisor.reviewCount} />
                </p>
                <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted">
                  {advisor.company && (
                    <li className="flex items-center gap-1.5">
                      <Building2 className="h-4 w-4 text-subtle" aria-hidden />
                      {advisor.company}
                    </li>
                  )}
                  <li className="flex items-center gap-1.5">
                    <Briefcase className="h-4 w-4 text-subtle" aria-hidden />
                    {advisor.yearsExperience}+ years experience
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Globe2 className="h-4 w-4 text-subtle" aria-hidden />
                    Based in {zoneName(advisor.timezone)}
                  </li>
                </ul>
              </div>
              <Link href={`/people/${advisor.slug}`} className="btn-ghost btn-sm">
                View profile
              </Link>
            </div>

            <p className="mt-5 whitespace-pre-line text-[15px] leading-relaxed text-ink">{advisor.bio}</p>

            {advisor.expertise.length > 0 && (
              <ul className="mt-4 flex flex-wrap gap-1.5">
                {advisor.expertise.map((t) => (
                  <li key={t.slug}>
                    <Link href={`/mentors?expertise=${t.slug}`} className="chip hover:text-ink">
                      {t.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="offerings">
            <h2 id="offerings" className="section-title mb-3">
              Sessions
            </h2>
            {advisor.offerings.length === 0 ? (
              <div className="card px-5 py-8 text-center text-sm text-muted">{firstName} hasn&apos;t listed any sessions yet.</div>
            ) : (
              <ul className="space-y-2">
                {advisor.offerings.map((o) => (
                  <OfferingRow key={o.id} o={o} slug={advisor.slug} selected={selected?.id === o.id} />
                ))}
              </ul>
            )}
          </section>

          <section aria-labelledby="reviews">
            <h2 id="reviews" className="section-title mb-3">
              Reviews
            </h2>
            {advisor.reviews.length === 0 ? (
              <div className="card px-5 py-8 text-center text-sm text-muted">
                No reviews yet. Reviews come from members who completed a session with {firstName}.
              </div>
            ) : (
              <>
                <ul className="space-y-2">
                  {advisor.reviews.map((r) => (
                    <li key={r.id} className="card p-4">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <Avatar name={r.author.name} image={r.author.image} color={r.author.color} size={32} />
                        <Link href={`/people/${r.author.slug}`} className="text-sm font-semibold text-ink hover:underline">
                          {r.author.name}
                        </Link>
                        <Stars rating={r.rating} />
                        <span className="text-xs text-subtle">{timeAgo(r.createdAt)}</span>
                      </div>
                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink">{r.body}</p>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-subtle">Only members who completed a session can leave a review, one per session.</p>
              </>
            )}
          </section>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-20" aria-label="Book a session">
          {advisor.viewerBooking && (
            <div className="card p-4">
              <p className="eyebrow">Your next session with {firstName}</p>
              <p className="mt-1.5 font-semibold text-ink">{advisor.viewerBooking.offeringTitle}</p>
              <p className="text-sm text-muted">{formatEventDate(advisor.viewerBooking.startsAt, tz)}</p>
              <p className="mt-2">
                <span
                  className={`chip ${advisor.viewerBooking.status === "confirmed" ? "bg-success-soft text-success" : "bg-warning-soft text-warning"}`}
                >
                  {STATUS_LABEL[advisor.viewerBooking.status] ?? advisor.viewerBooking.status}
                </span>
              </p>
              <Link href="/bookings" className="btn-ghost btn-sm mt-3 w-full">
                Manage your sessions
              </Link>
            </div>
          )}
          <div className="card p-5">
            <BookingPanel advisor={advisor} selected={selected} tz={tz} viewerTier={viewer.tier} firstName={firstName} />
          </div>
        </aside>
      </div>
    </div>
  );
}

function OfferingRow({ o, slug, selected }: { o: OfferingDTO; slug: string; selected: boolean }) {
  return (
    <li>
      <Link
        href={`/mentors/${slug}?offering=${o.id}`}
        scroll={false}
        aria-current={selected ? "true" : undefined}
        className={`card block p-4 transition-colors ${selected ? "border-brand ring-1 ring-brand" : "hover:border-line-strong"}`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-semibold text-ink">{o.title}</h3>
            <p className="mt-0.5 text-sm leading-relaxed text-muted">{o.description}</p>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 text-subtle" aria-hidden />
                {o.kind === "async_review" ? "Written review" : `${o.durationMin} min call`}
              </span>
              {o.isFree && o.minTier !== "free" && o.minTier !== "access" && <TierBadge tier={o.minTier} prefix="With" />}
            </p>
          </div>
          {o.isFree ? (
            <span className="chip shrink-0 bg-success-soft text-success">Free session</span>
          ) : (
            <span className="chip shrink-0">{o.priceLabel}</span>
          )}
        </div>
      </Link>
    </li>
  );
}

function BookingPanel({
  advisor,
  selected,
  tz,
  viewerTier,
  firstName,
}: {
  advisor: AdvisorDetailDTO;
  selected: OfferingDTO | null;
  tz: string;
  viewerTier: TierId;
  firstName: string;
}) {
  const heading = (
    <h2 className="section-title mb-3 flex items-center gap-2">
      <CalendarClock className="h-4 w-4 text-subtle" aria-hidden />
      {selected ? selected.title : "Book a session"}
    </h2>
  );
  const quiet = (text: ReactNode) => (
    <>
      {heading}
      <p className="text-sm text-muted">{text}</p>
    </>
  );

  if (advisor.viewerIsAdvisor) {
    return quiet(
      <>
        This is how members see your mentor page. Requests show up in{" "}
        <Link href="/bookings?view=mentoring" className="link">
          your sessions
        </Link>
        .
      </>,
    );
  }
  if (!selected) return quiet(`${firstName} hasn't listed any sessions yet.`);
  if (!advisor.isAcceptingBookings) return quiet(`${firstName} isn't taking bookings right now. Check back soon.`);
  if (!selected.isFree) {
    return quiet(
      <>
        Paid sessions open soon. For now you can book {firstName}&apos;s free sessions
        {advisor.hasFreeOffering ? "" : " once they list one"}.
      </>,
    );
  }

  const a = advisor.viewerAllowance;
  if (!tierAtLeast(viewerTier, selected.minTier)) {
    return (
      <>
        {heading}
        <UpgradeCallout needs={selected.minTier} message={`${selected.title} with ${firstName} is included with ${selected.minTierName}.`} />
      </>
    );
  }
  if (a && a.limit === 0) {
    return (
      <>
        {heading}
        <UpgradeCallout
          needs="access"
          message={`Free mentor sessions come with ${TIERS.access.name} (1 a month) and ${TIERS.pro.name} (4 a month).`}
        />
      </>
    );
  }
  if (a && a.remaining === 0) {
    const used = `You've used your ${a.limit} free ${a.limit === 1 ? "session" : "sessions"} this month.`;
    return a.upgradeTo ? (
      <>
        {heading}
        <UpgradeCallout
          needs={a.upgradeTo}
          message={`${used} ${TIERS[a.upgradeTo].name} includes ${TIERS[a.upgradeTo].limits.freeSessionsPerMonth} a month.`}
        />
      </>
    ) : (
      quiet(`${used} Your allowance resets on the 1st.`)
    );
  }
  if (advisor.slots.length === 0) return quiet(`${firstName} has no open times in the next three weeks. Check back soon.`);

  // Group open times by the member's own calendar day.
  const days: SlotDay[] = [];
  for (const s of advisor.slots) {
    const key = dayKey(s.startsAt, tz);
    let day = days.find((d) => d.key === key);
    if (!day) {
      day = {
        key,
        label: s.startsAt.toLocaleDateString("en-US", { timeZone: tz, weekday: "long", month: "short", day: "numeric" }),
        slots: [],
      };
      days.push(day);
    }
    day.slots.push({ id: s.id, time: s.startsAt.toLocaleTimeString("en-US", { timeZone: tz, hour: "numeric", minute: "2-digit" }) });
  }

  const allowanceNote =
    a?.remaining == null
      ? "Free with your plan."
      : `Uses 1 of your ${a.remaining} remaining free ${a.remaining === 1 ? "session" : "sessions"} this month.`;

  return (
    <>
      {heading}
      <BookingForm
        offeringId={selected.id}
        offeringTitle={selected.title}
        mentorFirstName={firstName}
        days={days}
        zoneLabel={zoneName(tz)}
        allowanceNote={allowanceNote}
      />
    </>
  );
}
