import { Check, ExternalLink, MapPin, Video } from "lucide-react";
import { getUpcomingEvents, getPastEvents, type EventDTO } from "@/lib/data/events";
import { toggleRsvpAction } from "@/app/actions";
import { formatEventDate, monthDay } from "@/lib/format";
import { requireUser } from "@/lib/data/auth";
import { TierBadge, UpgradeCallout } from "@/components/Tier";
import { tierAtLeast, type TierId } from "@/lib/membership/tiers";
import { safeTimeZone } from "@/lib/time";

export const dynamic = "force-dynamic";
export const metadata = { title: "Events" };

const TYPE_LABEL: Record<string, string> = {
  workshop: "Workshop",
  ama: "AMA",
  pitch_night: "Pitch night",
  demo_day: "Demo day",
  conference: "Conference",
  startup_week: "Startup week",
  founder_dinner: "Founder dinner",
};
const label = (s: string) => TYPE_LABEL[s] ?? s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());

export default async function EventsPage() {
  const [upcoming, past, viewer] = await Promise.all([getUpcomingEvents(), getPastEvents({ take: 4 }), requireUser()]);
  const tz = safeTimeZone(viewer.timezone);
  const zoneName = new Intl.DateTimeFormat("en-US", { timeZone: tz, timeZoneName: "long" })
    .formatToParts(new Date())
    .find((p) => p.type === "timeZoneName")?.value;

  return (
    <div className="max-w-[860px] space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">Events</h1>
          <p className="mt-1 text-sm text-muted">Workshops, AMAs and pitch nights, from Founda, partners and the wider community.</p>
        </div>
        <p className="text-xs text-subtle">Times shown in {zoneName ?? tz}. Change it in Settings.</p>
      </header>

      {upcoming.length === 0 ? (
        <div className="card px-6 py-12 text-center text-sm text-muted">Nothing on the calendar right now. Check back soon.</div>
      ) : (
        <ul className="space-y-3">
          {upcoming.map((e) => (
            <EventRow key={e.slug} event={e} viewerTier={viewer.tier} tz={tz} />
          ))}
        </ul>
      )}

      {past.length > 0 && (
        <section aria-labelledby="past" className="pt-4">
          <h2 id="past" className="section-title mb-3">
            Past events
          </h2>
          <ul className="space-y-3">
            {past.map((e) => (
              <EventRow key={e.slug} event={e} viewerTier={viewer.tier} tz={tz} past />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function EventRow({ event, past, viewerTier, tz }: { event: EventDTO; past?: boolean; viewerTier: TierId; tz: string }) {
  // Anyone already holding a seat can always see and release it.
  const locked = !event.viewerStatus && !tierAtLeast(viewerTier, event.minTier);
  const { month, day } = monthDay(event.startsAt, tz);

  return (
    <li className={`card flex flex-col gap-4 p-5 sm:flex-row sm:items-start ${past ? "opacity-70" : ""}`}>
      <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-md border border-line bg-surface-2 leading-none">
        <span className="text-[11px] font-semibold uppercase text-brand-text">{month}</span>
        <span className="mt-1 text-xl font-semibold text-ink">{day}</span>
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="chip">{label(event.type)}</span>
          {event.partner && <span className="chip">With {event.partner.name}</span>}
          {event.minTier !== "free" && <TierBadge tier={event.minTier} />}
          {event.source === "external" && <span className="chip">Hosted elsewhere</span>}
        </div>
        <h3 className="mt-2 text-[17px] font-semibold leading-snug text-ink">{event.title}</h3>
        <p className="mt-0.5 text-sm font-medium text-muted">{formatEventDate(event.startsAt, tz)}</p>
        <p className="mt-2 line-clamp-2 text-sm text-muted">{event.description}</p>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
          <li className="flex items-center gap-1.5">
            {event.isOnline ? <Video className="h-3.5 w-3.5 text-subtle" aria-hidden /> : <MapPin className="h-3.5 w-3.5 text-subtle" aria-hidden />}
            {event.isOnline ? "Online" : event.location}
          </li>
          <li>Hosted by {event.organizerName}</li>
          <li>{event.goingCount} going</li>
          <li>{event.priceLabel}</li>
        </ul>
      </div>

      <div className="flex shrink-0 flex-col gap-1 sm:w-36">
        {past ? (
          <span className="text-center text-xs text-subtle">Ended</span>
        ) : event.externalUrl ? (
          // We don't own this event's RSVP, so we link out rather than pretend.
          <a href={event.externalUrl} target="_blank" rel="noreferrer noopener" className="btn-ghost">
            Event site
            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
          </a>
        ) : locked ? (
          <UpgradeCallout compact needs={event.minTier} message={`For ${event.minTierName} members`} />
        ) : (
          <>
            <form action={toggleRsvpAction}>
              <input type="hidden" name="eventSlug" value={event.slug} />
              <button type="submit" className={`w-full ${event.viewerStatus ? "btn-ghost" : "btn-primary"}`}>
                {event.viewerStatus === "going" ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden /> Going
                  </>
                ) : event.viewerStatus === "waitlist" ? (
                  "On waitlist"
                ) : event.isFull ? (
                  "Join waitlist"
                ) : (
                  "RSVP"
                )}
              </button>
            </form>
            <span className="text-center text-xs text-subtle">
              {event.viewerStatus ? "Click to cancel" : event.isFull ? "Full" : `${event.spotsLeft} spots left`}
            </span>
          </>
        )}
      </div>
    </li>
  );
}
