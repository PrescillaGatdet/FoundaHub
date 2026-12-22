import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowRight, Users } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { requireUser } from "@/lib/data/auth";
import { getMentorBookings, getMyAllowance, getMyBookings, type BookingDTO } from "@/lib/data/advisors";
import { getUpcomingEvents } from "@/lib/data/events";
import { getMyGroups, type GroupSummaryDTO } from "@/lib/data/groups";
import { safeTimeZone } from "@/lib/time";
import { formatEventDate, monthDay } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const viewer = await requireUser();
  const tz = safeTimeZone(viewer.timezone);
  const [mine, mentoring, allowance, events, groups] = await Promise.all([
    getMyBookings(),
    getMentorBookings(),
    getMyAllowance(),
    getUpcomingEvents(),
    getMyGroups(),
  ]);

  // Sessions from both sides, soonest first.
  const sessions = [
    ...mine.filter((b) => b.isUpcoming).map((b) => ({ b, side: "mentee" as const })),
    ...mentoring.bookings.filter((b) => b.state === "confirmed").map((b) => ({ b, side: "mentor" as const })),
  ]
    .sort((x, y) => x.b.startsAt.getTime() - y.b.startsAt.getTime())
    .slice(0, 5);
  const requests = mentoring.bookings.filter((b) => b.state === "requested").length;
  const toReview = mine.filter((b) => b.state === "completed" && !b.review).length;
  const going = events.filter((e) => e.viewerStatus).slice(0, 4);

  return (
    <div className="max-w-[960px] space-y-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Welcome back, {viewer.name.split(" ")[0]}</h1>
        <p className="mt-1 text-sm text-muted">
          Your sessions, events and masterminds in one place.
          {allowance && allowance.limit !== 0 && (
            <>
              {" "}
              {allowance.remaining === null
                ? "Your plan includes unlimited free mentor sessions."
                : `${allowance.remaining} of ${allowance.limit} free mentor ${allowance.limit === 1 ? "session" : "sessions"} left this month.`}
            </>
          )}
        </p>
      </header>

      {(requests > 0 || toReview > 0) && (
        <div className="space-y-2">
          {requests > 0 && (
            <Nudge href="/bookings?view=mentoring" cta="Answer requests">
              {requests === 1 ? "A member is" : `${requests} members are`} waiting for you to confirm a session.
            </Nudge>
          )}
          {toReview > 0 && (
            <Nudge href="/bookings" cta="Leave a review">
              You have {toReview === 1 ? "a completed session" : `${toReview} completed sessions`} to review.
            </Nudge>
          )}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Upcoming sessions" href="/bookings" linkLabel="All sessions">
          {sessions.length === 0 ? (
            <EmptyLine>
              Nothing booked.{" "}
              <Link href="/mentors" className="link">
                Find a mentor
              </Link>
            </EmptyLine>
          ) : (
            sessions.map(({ b, side }) => <SessionLine key={b.id} b={b} side={side} tz={tz} />)
          )}
        </Panel>

        <Panel title="Events you're going to" href="/events" linkLabel="All events">
          {going.length === 0 ? (
            <EmptyLine>
              No RSVPs yet.{" "}
              <Link href="/events" className="link">
                See what&apos;s on
              </Link>
            </EmptyLine>
          ) : (
            going.map((e) => {
              const { month, day } = monthDay(e.startsAt, tz);
              return (
                <li key={e.slug} className="flex items-center gap-3 px-4 py-3">
                  <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-md border border-line bg-surface-2 leading-none">
                    <span className="text-[10px] font-semibold uppercase text-brand-text">{month}</span>
                    <span className="mt-0.5 text-base font-semibold text-ink">{day}</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{e.title}</p>
                    <p className="truncate text-xs text-muted">
                      {formatEventDate(e.startsAt, tz)}
                      {e.viewerStatus === "waitlist" && " · On the waitlist"}
                    </p>
                  </div>
                </li>
              );
            })
          )}
        </Panel>

        <Panel title="Your masterminds" href="/groups" linkLabel="Browse">
          {groups.length === 0 ? (
            <EmptyLine>
              You haven&apos;t joined a mastermind.{" "}
              <Link href="/groups" className="link">
                Find one
              </Link>
            </EmptyLine>
          ) : (
            groups.slice(0, 5).map((g) => (
              <li key={g.slug}>
                <Link href={`/groups/${g.slug}`} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2">
                  <GroupCover group={g} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-ink">{g.title}</p>
                    <p className="text-xs text-muted">
                      {g.memberCount} {g.memberCount === 1 ? "member" : "members"}
                      {g.viewerRole && g.viewerRole !== "member" && ` · You're the ${g.viewerRole}`}
                    </p>
                  </div>
                </Link>
              </li>
            ))
          )}
        </Panel>
      </div>
    </div>
  );
}

function Panel({ title, href, linkLabel, children }: { title: string; href: string; linkLabel: string; children: ReactNode }) {
  return (
    <section className="card overflow-hidden">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <h2 className="section-title">{title}</h2>
        <Link href={href} className="text-xs font-semibold text-brand-text hover:underline">
          {linkLabel}
        </Link>
      </div>
      <ul className="divide-y divide-line">{children}</ul>
    </section>
  );
}

function EmptyLine({ children }: { children: ReactNode }) {
  return <li className="px-4 py-6 text-center text-sm text-muted">{children}</li>;
}

function Nudge({ href, cta, children }: { href: string; cta: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand/30 bg-brand-soft px-4 py-3">
      <p className="text-sm text-ink">{children}</p>
      <Link href={href} className="btn-primary btn-sm">
        {cta}
        <ArrowRight className="h-3.5 w-3.5" aria-hidden />
      </Link>
    </div>
  );
}

function SessionLine({ b, side, tz }: { b: BookingDTO; side: "mentee" | "mentor"; tz: string }) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <Avatar name={b.person.name} image={b.person.image} color={b.person.color} size={36} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-ink">
          {b.offeringTitle} {side === "mentee" ? "with" : "for"} {b.person.name}
        </p>
        <p className="truncate text-xs text-muted">{formatEventDate(b.startsAt, tz)}</p>
      </div>
      {b.state === "requested" ? (
        <span className="chip shrink-0 bg-warning-soft text-warning">Awaiting confirmation</span>
      ) : (
        <span className="chip shrink-0 bg-success-soft text-success">Confirmed</span>
      )}
    </li>
  );
}

/** The group's cover photo when it has one, otherwise a quiet icon tile. */
function GroupCover({ group }: { group: GroupSummaryDTO }) {
  const cover = group.coverImage;
  if (cover) {
    // eslint-disable-next-line @next/next/no-img-element -- uploaded cover, sized here
    return <img src={cover} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-md object-cover" />;
  }
  return (
    <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-surface-3 text-subtle">
      <Users className="h-[18px] w-[18px]" />
    </span>
  );
}
