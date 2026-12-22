import type { ReactNode } from "react";
import Link from "next/link";
import { CheckCircle2, Video } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import {
  CancelBookingButton,
  CompleteBookingForm,
  MentorCancelButton,
  RespondToRequestForm,
  ReviewForm,
} from "@/components/mentors/BookingActions";
import { Stars } from "@/components/mentors/Stars";
import { getMentorBookings, getMyBookings, type BookingDTO, type BookingState } from "@/lib/data/advisors";
import { requireUser } from "@/lib/data/auth";
import { safeTimeZone } from "@/lib/time";
import { formatEventDate } from "@/lib/format";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your sessions" };

type Side = "mentee" | "mentor";

const STATE: Record<BookingState, { mentee: string; mentor: string; tone: string }> = {
  requested: { mentee: "Waiting for confirmation", mentor: "Needs your answer", tone: "bg-warning-soft text-warning" },
  confirmed: { mentee: "Confirmed", mentor: "Confirmed", tone: "bg-success-soft text-success" },
  ended: { mentee: "Session time passed", mentor: "Needs wrap-up", tone: "bg-surface-3 text-muted" },
  completed: { mentee: "Completed", mentor: "Completed", tone: "bg-surface-3 text-muted" },
  no_show: { mentee: "Missed", mentor: "Missed", tone: "bg-surface-3 text-muted" },
  expired: { mentee: "Not confirmed in time", mentor: "Expired", tone: "bg-surface-3 text-muted" },
  cancelled: { mentee: "Cancelled", mentor: "Cancelled", tone: "bg-surface-3 text-muted" },
};

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string | string[]; requested?: string | string[] }>;
}) {
  const [sp, viewer, mine, mentoring] = await Promise.all([searchParams, requireUser(), getMyBookings(), getMentorBookings()]);
  const tz = safeTimeZone(viewer.timezone);
  const zone =
    new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "long" }).formatToParts(new Date()).find((p) => p.type === "timeZoneName")
      ?.value ?? tz;
  const view: Side = mentoring.isMentor && sp.view === "mentoring" ? "mentor" : "mentee";
  const pendingForMe = mentoring.bookings.filter((b) => b.state === "requested").length;

  return (
    <div className="max-w-[860px] space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">Your sessions</h1>
          <p className="mt-1 text-sm text-muted">
            {mentoring.isMentor ? "Sessions you've booked, and requests from members who want time with you." : "Mentor sessions you've booked."}
          </p>
        </div>
        <p className="text-xs text-subtle">Times shown in {zone}. Change it in Settings.</p>
      </header>

      {mentoring.isMentor && (
        <nav aria-label="Session views" className="flex gap-1 border-b border-line">
          {(
            [
              ["mentee", "Booked by you", "/bookings"],
              ["mentor", "Mentoring", "/bookings?view=mentoring"],
            ] as const
          ).map(([key, label, href]) => (
            <Link
              key={key}
              href={href}
              aria-current={key === view ? "page" : undefined}
              className={`-mb-px flex items-center gap-2 border-b-2 px-3 pb-2.5 pt-1 text-sm font-semibold ${
                key === view ? "border-brand text-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {label}
              {key === "mentor" && pendingForMe > 0 && (
                <span className="grid h-5 min-w-5 place-items-center rounded-full bg-brand px-1.5 text-[11px] text-on-brand">{pendingForMe}</span>
              )}
            </Link>
          ))}
        </nav>
      )}

      {sp.requested && view === "mentee" && (
        <div role="status" className="flex items-start gap-3 rounded-lg border border-success/30 bg-success-soft px-4 py-3">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
          <p className="text-sm text-ink">
            <span className="font-semibold">Request sent.</span> Your mentor will confirm or decline, and you&apos;ll get a notification
            either way. If they decline, the session goes back into your allowance.
          </p>
        </div>
      )}

      {view === "mentee" ? <MenteeView bookings={mine} tz={tz} /> : <MentorView bookings={mentoring.bookings} tz={tz} />}
    </div>
  );
}

function MenteeView({ bookings, tz }: { bookings: BookingDTO[]; tz: string }) {
  const upcoming = bookings.filter((b) => b.isUpcoming).reverse();
  const past = bookings.filter((b) => !b.isUpcoming);
  const toReview = past.filter((b) => b.state === "completed" && !b.review);

  return (
    <>
      <Section title="Upcoming" count={upcoming.length}>
        {upcoming.length === 0 ? (
          <Empty>
            Nothing booked yet.{" "}
            <Link href="/mentors" className="link">
              Find a mentor
            </Link>
          </Empty>
        ) : (
          upcoming.map((b) => (
            <BookingRow key={b.id} b={b} side="mentee" tz={tz} action={<CancelBookingButton bookingId={b.id} />} />
          ))
        )}
      </Section>

      {toReview.length > 0 && (
        <Section title="Leave a review" count={toReview.length}>
          {toReview.map((b) => (
            <BookingRow key={b.id} b={b} side="mentee" tz={tz} footer={<Footer><ReviewForm bookingId={b.id} mentorFirstName={b.person.name.split(" ")[0]} /></Footer>} />
          ))}
        </Section>
      )}

      {past.length > toReview.length && (
        <Section title="Past">
          {past
            .filter((b) => !toReview.includes(b))
            .map((b) => (
              <BookingRow key={b.id} b={b} side="mentee" tz={tz} muted footer={b.review && <ReviewLine label="Your review" review={b.review} />} />
            ))}
        </Section>
      )}
    </>
  );
}

function MentorView({ bookings, tz }: { bookings: BookingDTO[]; tz: string }) {
  const requests = bookings.filter((b) => b.state === "requested").reverse();
  const confirmed = bookings.filter((b) => b.state === "confirmed").reverse();
  const wrapUp = bookings.filter((b) => b.state === "ended");
  const done = bookings.filter((b) => !["requested", "confirmed", "ended"].includes(b.state));

  return (
    <>
      <Section title="Requests" count={requests.length}>
        {requests.length === 0 ? (
          <Empty>No requests waiting. New ones appear here and in your notifications.</Empty>
        ) : (
          requests.map((b) => (
            <BookingRow key={b.id} b={b} side="mentor" tz={tz} footer={<Footer><RespondToRequestForm bookingId={b.id} /></Footer>} />
          ))
        )}
      </Section>

      <Section title="Coming up" count={confirmed.length}>
        {confirmed.length === 0 ? (
          <Empty>No confirmed sessions coming up.</Empty>
        ) : (
          confirmed.map((b) => (
            <BookingRow key={b.id} b={b} side="mentor" tz={tz} action={<MentorCancelButton bookingId={b.id} />} />
          ))
        )}
      </Section>

      {wrapUp.length > 0 && (
        <Section title="Did these happen?" count={wrapUp.length}>
          {wrapUp.map((b) => (
            <BookingRow key={b.id} b={b} side="mentor" tz={tz} footer={<Footer><CompleteBookingForm bookingId={b.id} /></Footer>} />
          ))}
        </Section>
      )}

      {done.length > 0 && (
        <Section title="Past">
          {done.map((b) => (
            <BookingRow key={b.id} b={b} side="mentor" tz={tz} muted footer={b.review && <ReviewLine label="Their review" review={b.review} />} />
          ))}
        </Section>
      )}
    </>
  );
}

function Section({ title, count, children }: { title: string; count?: number; children: ReactNode }) {
  return (
    <section className="pt-2">
      <h2 className="section-title mb-3 flex items-center gap-2">
        {title}
        {count ? <span className="chip h-5 px-1.5">{count}</span> : null}
      </h2>
      <ul className="space-y-3">{children}</ul>
    </section>
  );
}

function Footer({ children }: { children: ReactNode }) {
  return <div className="mt-4 border-t border-line pt-4">{children}</div>;
}

function ReviewLine({ label, review }: { label: string; review: { rating: number; body: string } }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-sm text-muted">
      <span className="text-xs font-semibold text-subtle">{label}</span>
      <Stars rating={review.rating} size={13} />
      <span className="line-clamp-1 min-w-0 flex-1">{review.body}</span>
    </div>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <li className="card px-6 py-10 text-center text-sm text-muted">{children}</li>;
}

/** One booking, seen from the mentee's or the mentor's side. */
function BookingRow({
  b,
  side,
  tz,
  muted,
  action,
  footer,
}: {
  b: BookingDTO;
  side: Side;
  tz: string;
  muted?: boolean;
  /** A small control beside the details. */
  action?: ReactNode;
  /** Full-width content underneath, such as a form. */
  footer?: ReactNode;
}) {
  const state = STATE[b.state];
  const href = side === "mentee" ? `/mentors/${b.person.slug}` : `/people/${b.person.slug}`;

  return (
    <li className="card p-5">
      <div className="flex flex-wrap items-start gap-4">
        <Link href={href} className="rounded-full">
          <Avatar name={b.person.name} image={b.person.image} color={b.person.color} size={44} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className={`font-semibold ${muted ? "text-muted" : "text-ink"}`}>{b.offeringTitle}</h3>
            <span className={`chip ${state.tone}`}>{state[side]}</span>
          </div>
          <p className="mt-0.5 text-sm text-muted">
            {side === "mentee" ? "with " : "for "}
            <Link href={href} className="font-medium text-ink hover:underline">
              {b.person.name}
            </Link>
            {" · "}
            {formatEventDate(b.startsAt, tz)}
            {b.offeringKind !== "async_review" && ` · ${b.durationMin} min`}
          </p>
          {b.note && (
            <p className="mt-2 whitespace-pre-line rounded-md bg-surface-2 px-3 py-2 text-sm text-ink">
              <span className="sr-only">{side === "mentor" ? "Their note: " : "Your note: "}</span>
              {b.note}
            </p>
          )}
          {b.meetingUrl && b.isUpcoming && (
            <a href={b.meetingUrl} target="_blank" rel="noreferrer noopener" className="btn-primary btn-sm mt-3">
              <Video className="h-4 w-4" aria-hidden />
              Join call
            </a>
          )}
          {side === "mentee" && b.state === "confirmed" && !b.meetingUrl && (
            <p className="mt-2 text-xs text-subtle">{b.person.name.split(" ")[0]} will send the call link before the session.</p>
          )}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </div>
      {footer}
    </li>
  );
}
