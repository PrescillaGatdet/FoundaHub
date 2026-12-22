import "server-only";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, requireUser, Forbidden, UpgradeRequired, type SessionUser } from "./auth";
import { countFreeSessionsThisMonth } from "./membership";
import { TIERS, parseMinTier, tierAtLeast, type TierId } from "@/lib/membership/tiers";
import { toAuthor, toTag, formatPrice, type AuthorDTO, type TagDTO } from "./dto";

// Mentorship. Mentors and expert consultants are the same model: an offering
// with `priceCents === 0` is a free mentor session, anything above is paid
// consulting. Paid sessions are not bookable yet (no payments), so
// `createBooking` refuses them and the pages say "Paid sessions open soon".
//
// Free sessions draw down the member's monthly allowance
// (`TIERS[tier].limits.freeSessionsPerMonth`): Community 0, Access 1, Pro 4.
//
// Lifecycle of a booking:
//   requested  → the mentee asked; the mentor confirms or declines
//   confirmed  → the mentor said yes
//   completed  → the mentor marked it done after it happened (mentee can review)
//   no_show    → the mentor marked that the mentee did not come
//   cancelled  → declined by the mentor or cancelled by the mentee; the slot is freed
//
// Who may do what is decided here, never on the page:
//   mentee  → book, cancel their own upcoming booking, review a completed one
//   mentor  → confirm, decline or cancel a booking with them, mark it completed / no-show

export type OfferingDTO = {
  id: string;
  title: string;
  description: string;
  kind: string;
  durationMin: number;
  priceCents: number;
  priceLabel: string;
  isFree: boolean;
  minTier: TierId;
  minTierName: string;
};

export type AdvisorSummaryDTO = {
  slug: string;
  user: AuthorDTO;
  headline: string;
  bio: string;
  company: string | null;
  yearsExperience: number;
  timezone: string;
  isAcceptingBookings: boolean;
  ratingAvg: number;
  reviewCount: number;
  expertise: TagDTO[];
  hasFreeOffering: boolean;
  hasPaidOffering: boolean;
  offerings: OfferingDTO[];
};

export type SlotDTO = { id: string; startsAt: Date; endsAt: Date };

export type ReviewDTO = { id: string; rating: number; body: string; createdAt: Date; author: AuthorDTO };

/** The viewer's plan and what is left of this month's free sessions. */
export type AllowanceDTO = {
  tier: TierId;
  tierName: string;
  used: number;
  /** null = unlimited. */
  limit: number | null;
  /** null = unlimited. */
  remaining: number | null;
  /** The plan to suggest when the allowance is used up; null when none is for sale. */
  upgradeTo: TierId | null;
};

export type AdvisorDetailDTO = AdvisorSummaryDTO & {
  slots: SlotDTO[];
  reviews: ReviewDTO[];
  viewerBooking: { id: string; startsAt: Date; status: string; offeringTitle: string } | null;
  viewerIsAdvisor: boolean;
  viewerAllowance: AllowanceDTO | null;
};

const toOffering = (o: {
  id: string;
  title: string;
  description: string;
  kind: string;
  durationMin: number;
  priceCents: number;
  minTier: string;
}): OfferingDTO => ({
  id: o.id,
  title: o.title,
  description: o.description,
  kind: o.kind,
  durationMin: o.durationMin,
  priceCents: o.priceCents,
  priceLabel: formatPrice(o.priceCents),
  isFree: o.priceCents === 0,
  minTier: parseMinTier(o.minTier),
  minTierName: TIERS[parseMinTier(o.minTier)].name,
});

const authorSelect = { slug: true, name: true, headline: true, image: true, color: true } as const;

const summarySelect = {
  headline: true,
  bio: true,
  company: true,
  yearsExperience: true,
  timezone: true,
  isAcceptingBookings: true,
  ratingAvg: true,
  reviewCount: true,
  user: { select: authorSelect },
  expertise: { select: { tag: { select: { name: true, slug: true, kind: true, color: true } } } },
  offerings: {
    where: { isActive: true },
    orderBy: { priceCents: "asc" },
    select: {
      id: true,
      title: true,
      description: true,
      kind: true,
      durationMin: true,
      priceCents: true,
      minTier: true,
    },
  },
} as const;

type SummaryRow = {
  headline: string;
  bio: string;
  company: string | null;
  yearsExperience: number;
  timezone: string;
  isAcceptingBookings: boolean;
  ratingAvg: number;
  reviewCount: number;
  user: { slug: string; name: string; headline: string | null; image: string | null; color: string };
  expertise: { tag: { name: string; slug: string; kind: string; color: string } }[];
  offerings: {
    id: string;
    title: string;
    description: string;
    kind: string;
    durationMin: number;
    priceCents: number;
    minTier: string;
  }[];
};

function toSummary(a: SummaryRow): AdvisorSummaryDTO {
  const offerings = a.offerings.map(toOffering);
  return {
    // A mentor is addressed by their user slug — one identity, one URL.
    slug: a.user.slug,
    user: toAuthor(a.user),
    headline: a.headline,
    bio: a.bio,
    company: a.company,
    yearsExperience: a.yearsExperience,
    timezone: a.timezone,
    isAcceptingBookings: a.isAcceptingBookings,
    ratingAvg: a.ratingAvg,
    reviewCount: a.reviewCount,
    expertise: a.expertise.map((e) => toTag(e.tag)),
    hasFreeOffering: offerings.some((o) => o.isFree),
    hasPaidOffering: offerings.some((o) => !o.isFree),
    offerings,
  };
}

/** Only Access and Pro are sold right now, so nothing points past Pro. */
function upgradeFor(tier: TierId): TierId | null {
  if (tier === "free") return "access";
  if (tier === "access") return "pro";
  return null;
}

async function allowanceFor(user: SessionUser): Promise<AllowanceDTO> {
  const limit = TIERS[user.tier].limits.freeSessionsPerMonth;
  const used = await countFreeSessionsThisMonth(user.id);
  return {
    tier: user.tier,
    tierName: TIERS[user.tier].name,
    used,
    limit,
    remaining: limit === null ? null : Math.max(0, limit - used),
    upgradeTo: upgradeFor(user.tier),
  };
}

/** The signed-in member's free-session allowance for this month, or null. */
export async function getMyAllowance(): Promise<AllowanceDTO | null> {
  const viewer = await getCurrentUser();
  return viewer ? allowanceFor(viewer) : null;
}

/** Expertise tags that at least one mentor has, for the directory filter. */
export async function getExpertiseTags(): Promise<TagDTO[]> {
  const tags = await prisma.tag.findMany({
    where: { advisors: { some: {} } },
    orderBy: { name: "asc" },
    select: { name: true, slug: true, kind: true, color: true },
  });
  return tags.map(toTag);
}

export async function getAdvisors(options?: {
  expertiseSlug?: string;
  /** "free" = has a free offering, "paid" = has a paid one. */
  price?: "all" | "free" | "paid";
  /** Matches name, headline, bio or company. */
  q?: string;
}): Promise<AdvisorSummaryDTO[]> {
  const q = options?.q?.trim().slice(0, 80);
  const rows = await prisma.advisorProfile.findMany({
    where: {
      AND: [
        options?.expertiseSlug ? { expertise: { some: { tag: { slug: options.expertiseSlug } } } } : {},
        options?.price === "free" ? { offerings: { some: { isActive: true, priceCents: 0 } } } : {},
        options?.price === "paid" ? { offerings: { some: { isActive: true, priceCents: { gt: 0 } } } } : {},
        q
          ? {
              OR: [
                { headline: { contains: q, mode: "insensitive" as const } },
                { bio: { contains: q, mode: "insensitive" as const } },
                { company: { contains: q, mode: "insensitive" as const } },
                { user: { name: { contains: q, mode: "insensitive" as const } } },
                { expertise: { some: { tag: { name: { contains: q, mode: "insensitive" as const } } } } },
              ],
            }
          : {},
      ],
    },
    orderBy: [{ isAcceptingBookings: "desc" }, { ratingAvg: "desc" }],
    select: summarySelect,
  });
  return rows.map(toSummary);
}

export async function getAdvisor(slug: string): Promise<AdvisorDetailDTO | null> {
  const viewer = await getCurrentUser();
  const now = new Date();

  const advisor = await prisma.advisorProfile.findFirst({
    where: { user: { slug } },
    select: {
      ...summarySelect,
      id: true,
      userId: true,
      slots: {
        // Open times in the next three weeks that nobody has taken.
        where: { startsAt: { gt: now, lt: new Date(now.getTime() + 21 * 86_400_000) }, booking: null },
        orderBy: { startsAt: "asc" },
        take: 40,
        select: { id: true, startsAt: true, endsAt: true },
      },
      reviews: {
        orderBy: { createdAt: "desc" },
        take: 10,
        select: { id: true, rating: true, body: true, createdAt: true, author: { select: authorSelect } },
      },
    },
  });

  if (!advisor) return null;

  const [allowance, viewerBooking] = await Promise.all([
    viewer ? allowanceFor(viewer) : null,
    viewer
      ? prisma.booking.findFirst({
          where: {
            advisorId: advisor.id,
            menteeId: viewer.id,
            status: { in: ["requested", "confirmed"] },
            startsAt: { gt: now },
          },
          orderBy: { startsAt: "asc" },
          select: { id: true, startsAt: true, status: true, offering: { select: { title: true } } },
        })
      : null,
  ]);

  return {
    ...toSummary(advisor),
    slots: advisor.slots,
    reviews: advisor.reviews.map((r) => ({
      id: r.id,
      rating: r.rating,
      body: r.body,
      createdAt: r.createdAt,
      author: toAuthor(r.author),
    })),
    viewerBooking: viewerBooking
      ? {
          id: viewerBooking.id,
          startsAt: viewerBooking.startsAt,
          status: viewerBooking.status,
          offeringTitle: viewerBooking.offering.title,
        }
      : null,
    viewerIsAdvisor: viewer?.id === advisor.userId,
    viewerAllowance: allowance,
  };
}

// ---------------------------------------------------------------------------
// Bookings
// ---------------------------------------------------------------------------

/**
 * What the member should read, which can differ from the stored status: a
 * request nobody confirmed before its start time has expired, and a confirmed
 * session whose time has passed is waiting for the mentor to wrap it up.
 */
export type BookingState = "requested" | "confirmed" | "completed" | "cancelled" | "no_show" | "expired" | "ended";

export type BookingDTO = {
  id: string;
  startsAt: Date;
  endsAt: Date;
  status: string;
  state: BookingState;
  isUpcoming: boolean;
  meetingUrl: string | null;
  note: string | null;
  offeringTitle: string;
  offeringKind: string;
  durationMin: number;
  isFree: boolean;
  /** The other person: the mentor for a mentee's list, the mentee for a mentor's. */
  person: AuthorDTO;
  review: { rating: number; body: string } | null;
};

const bookingSelect = {
  id: true,
  startsAt: true,
  status: true,
  meetingUrl: true,
  menteeNote: true,
  slot: { select: { endsAt: true } },
  offering: { select: { title: true, kind: true, durationMin: true, priceCents: true } },
  advisor: { select: { user: { select: authorSelect } } },
  mentee: { select: authorSelect },
  review: { select: { rating: true, body: true } },
} as const;

type BookingRow = {
  id: string;
  startsAt: Date;
  status: string;
  meetingUrl: string | null;
  menteeNote: string | null;
  slot: { endsAt: Date } | null;
  offering: { title: string; kind: string; durationMin: number; priceCents: number };
  advisor: { user: AuthorDTO };
  mentee: AuthorDTO;
  review: { rating: number; body: string } | null;
};

function toBooking(b: BookingRow, side: "mentee" | "mentor", now: Date): BookingDTO {
  const endsAt = b.slot?.endsAt ?? new Date(b.startsAt.getTime() + Math.max(b.offering.durationMin, 15) * 60_000);
  const isOpen = b.status === "requested" || b.status === "confirmed";
  const started = b.startsAt <= now;
  const state: BookingState =
    b.status === "requested" && started
      ? "expired"
      : b.status === "confirmed" && started
        ? "ended"
        : (b.status as BookingState);
  return {
    id: b.id,
    startsAt: b.startsAt,
    endsAt,
    status: b.status,
    state,
    isUpcoming: isOpen && !started,
    meetingUrl: b.status === "confirmed" ? b.meetingUrl : null,
    note: b.menteeNote,
    offeringTitle: b.offering.title,
    offeringKind: b.offering.kind,
    durationMin: b.offering.durationMin,
    isFree: b.offering.priceCents === 0,
    person: toAuthor(side === "mentee" ? b.advisor.user : b.mentee),
    review: b.review,
  };
}

/** The caller's own bookings as a mentee. Scoped by `menteeId` — no id to tamper with. */
export async function getMyBookings(): Promise<BookingDTO[]> {
  const user = await requireUser();
  const rows = await prisma.booking.findMany({
    where: { menteeId: user.id },
    orderBy: { startsAt: "desc" },
    take: 100,
    select: bookingSelect,
  });
  const now = new Date();
  return rows.map((b) => toBooking(b, "mentee", now));
}

/** Bookings with the caller as the mentor. `isMentor` is false for members without a mentor profile. */
export async function getMentorBookings(): Promise<{ isMentor: boolean; bookings: BookingDTO[] }> {
  const user = await requireUser();
  const profile = await prisma.advisorProfile.findUnique({ where: { userId: user.id }, select: { id: true } });
  if (!profile) return { isMentor: false, bookings: [] };

  const rows = await prisma.booking.findMany({
    where: { advisorId: profile.id },
    orderBy: { startsAt: "desc" },
    take: 100,
    select: bookingSelect,
  });
  const now = new Date();
  return { isMentor: true, bookings: rows.map((b) => toBooking(b, "mentor", now)) };
}

// ---------------------------------------------------------------------------
// Mutations. Every message thrown as `Forbidden` is written for the member to
// read; actions show it as-is. Anything else is a bug and stays a 500.
// ---------------------------------------------------------------------------

function isUniqueViolation(e: unknown) {
  return typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002";
}

const bookingInput = z.object({
  offeringId: z.string().min(1, "Choose what you want to book."),
  slotId: z.string().min(1, "Pick a time."),
  note: z.string().trim().max(500, "Keep the note under 500 characters.").optional(),
});

/**
 * Requests a free session. The mentor then confirms or declines it. A request
 * counts against the month's allowance straight away (so nobody can queue up
 * more requests than their plan covers); a decline or cancellation gives it back.
 */
export async function createBooking(raw: {
  offeringId: unknown;
  slotId: unknown;
  note?: unknown;
}): Promise<{ id: string; advisorSlug: string }> {
  const user = await requireUser();
  const input = bookingInput.parse({
    offeringId: raw.offeringId ?? "",
    slotId: raw.slotId ?? "",
    note: raw.note ?? undefined,
  });

  const offering = await prisma.offering.findUnique({
    where: { id: input.offeringId },
    select: {
      id: true,
      title: true,
      priceCents: true,
      minTier: true,
      isActive: true,
      advisorId: true,
      advisor: { select: { isAcceptingBookings: true, userId: true, user: { select: { slug: true, name: true } } } },
    },
  });
  if (!offering || !offering.isActive) throw new Forbidden("That session is no longer offered.");
  if (offering.priceCents > 0) throw new Forbidden("Paid sessions open soon. You can book free sessions now.");
  if (!offering.advisor.isAcceptingBookings) {
    throw new Forbidden(`${offering.advisor.user.name} isn't taking bookings right now.`);
  }
  if (offering.advisor.userId === user.id) throw new Forbidden("You can't book a session with yourself.");

  const minTier = parseMinTier(offering.minTier);
  if (!tierAtLeast(user.tier, minTier)) {
    throw new UpgradeRequired(minTier, `${offering.title} is included with ${TIERS[minTier].name}.`);
  }

  const limit = TIERS[user.tier].limits.freeSessionsPerMonth;
  const limitError = () => {
    const next = upgradeFor(user.tier);
    if (limit === 0) {
      return new UpgradeRequired("access", "Free mentor sessions come with Founder Access (1 a month) and Founder Pro (4 a month).");
    }
    const used = `You've used your ${limit} free session${limit === 1 ? "" : "s"} this month.`;
    return next
      ? new UpgradeRequired(next, `${used} ${TIERS[next].name} includes ${TIERS[next].limits.freeSessionsPerMonth ?? "unlimited"} a month.`)
      : new Forbidden(`${used} Your allowance resets on the 1st.`);
  };
  if (limit !== null && (await countFreeSessionsThisMonth(user.id)) >= limit) throw limitError();

  const slot = await prisma.availabilitySlot.findUnique({
    where: { id: input.slotId },
    select: { id: true, advisorId: true, startsAt: true, booking: { select: { id: true } } },
  });
  // The slot must belong to this mentor, be unclaimed, and be in the future.
  if (!slot || slot.advisorId !== offering.advisorId) throw new Forbidden("That time isn't available. Pick another.");
  if (slot.booking) throw new Forbidden("Someone just took that time. Pick another.");
  if (slot.startsAt <= new Date()) throw new Forbidden("That time has already passed. Pick another.");

  // Nobody can be in two sessions at once. Sessions run up to an hour, so any
  // open booking starting within an hour either side of this one overlaps.
  const clash = await prisma.booking.findFirst({
    where: {
      menteeId: user.id,
      status: { in: ["requested", "confirmed"] },
      startsAt: { gt: new Date(slot.startsAt.getTime() - 60 * 60_000), lt: new Date(slot.startsAt.getTime() + 60 * 60_000) },
    },
    select: { advisor: { select: { user: { select: { name: true } } } } },
  });
  if (clash) {
    throw new Forbidden(`You already have a session with ${clash.advisor.user.name} around then. Pick another time.`);
  }

  // The check above is the fast answer; this one is the rule. Count and insert
  // under a per-member lock so two requests at once can't both use the last
  // free session. The slot's unique index stops two members taking one time.
  let booking: { id: string };
  try {
    booking = await prisma.$transaction(async (tx) => {
      if (limit !== null) {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"free-sessions:" + user.id}))`;
        if ((await countFreeSessionsThisMonth(user.id, tx)) >= limit) throw limitError();
      }
      return tx.booking.create({
        data: {
          offeringId: offering.id,
          advisorId: offering.advisorId,
          menteeId: user.id,
          slotId: slot.id,
          startsAt: slot.startsAt,
          status: "requested",
          menteeNote: input.note || null,
        },
        select: { id: true },
      });
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new Forbidden("Someone just took that time. Pick another.");
    throw e;
  }

  await prisma.notification.create({
    data: {
      userId: offering.advisor.userId,
      actorId: user.id,
      kind: "booking",
      title: `${user.name} asked for a session: ${offering.title}`,
      href: "/bookings?view=mentoring",
    },
  });

  return { id: booking.id, advisorSlug: offering.advisor.user.slug };
}

/** Loads a booking with everything the permission checks below need. */
async function loadBooking(bookingId: string) {
  if (!bookingId) throw new Forbidden("That booking no longer exists.");
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      menteeId: true,
      advisorId: true,
      status: true,
      startsAt: true,
      offering: { select: { title: true } },
      advisor: { select: { userId: true, user: { select: { name: true, slug: true } } } },
      mentee: { select: { name: true } },
      review: { select: { id: true } },
    },
  });
  if (!booking) throw new Forbidden("That booking no longer exists.");
  return booking;
}

const meetingUrl = z
  .string()
  .trim()
  .max(300)
  .refine((v) => v === "" || /^https:\/\/[^\s]+$/i.test(v), "The meeting link should start with https://")
  .optional();

/** The mentor accepts a request. Optionally attaches the call link. */
export async function confirmBooking(input: { bookingId: string; meetingUrl?: unknown }): Promise<void> {
  const user = await requireUser();
  const url = meetingUrl.parse(input.meetingUrl ?? undefined);
  const booking = await loadBooking(input.bookingId);

  if (booking.advisor.userId !== user.id) throw new Forbidden("Only the mentor can confirm this session.");
  if (booking.status !== "requested") throw new Forbidden("This request has already been answered.");
  if (booking.startsAt <= new Date()) throw new Forbidden("The time for this request has passed.");

  // Guarded on status so a double click, or a mentee cancelling at the same
  // moment, can't confirm a booking that is no longer a request.
  const { count } = await prisma.booking.updateMany({
    where: { id: booking.id, status: "requested" },
    data: { status: "confirmed", meetingUrl: url || null },
  });
  if (count === 0) throw new Forbidden("This request has already been answered.");

  await prisma.notification.create({
    data: {
      userId: booking.menteeId,
      actorId: user.id,
      kind: "booking",
      title: `${booking.advisor.user.name} confirmed your session: ${booking.offering.title}`,
      href: "/bookings",
    },
  });
}

/** The mentor says no to a request, or calls off a confirmed session that hasn't happened. */
export async function declineBooking(bookingId: string): Promise<void> {
  const user = await requireUser();
  const booking = await loadBooking(bookingId);

  if (booking.advisor.userId !== user.id) throw new Forbidden("Only the mentor can decline this session.");
  if (booking.status !== "requested" && booking.status !== "confirmed") {
    throw new Forbidden("This session can no longer be changed.");
  }
  if (booking.status === "confirmed" && booking.startsAt <= new Date()) {
    throw new Forbidden("This session has already started. Mark it as completed or missed instead.");
  }

  const { count } = await prisma.booking.updateMany({
    where: { id: booking.id, status: booking.status },
    // Freeing the slot lets someone else book that time.
    data: { status: "cancelled", slotId: null },
  });
  if (count === 0) throw new Forbidden("This session changed while you were looking. Refresh and try again.");

  await prisma.notification.create({
    data: {
      userId: booking.menteeId,
      actorId: user.id,
      kind: "booking",
      title:
        booking.status === "requested"
          ? `${booking.advisor.user.name} can't take your session request. It doesn't count against your free sessions.`
          : `${booking.advisor.user.name} cancelled your session: ${booking.offering.title}`,
      href: `/mentors/${booking.advisor.user.slug}`,
    },
  });
}

/** The mentee cancels their own request or upcoming session. */
export async function cancelBooking(bookingId: string): Promise<void> {
  const user = await requireUser();
  const booking = await loadBooking(bookingId);

  if (booking.menteeId !== user.id) throw new Forbidden("Only the person who booked can cancel this session.");
  if (booking.status !== "requested" && booking.status !== "confirmed") {
    throw new Forbidden("This session can no longer be cancelled.");
  }
  if (booking.startsAt <= new Date()) throw new Forbidden("This session has already started.");

  const { count } = await prisma.booking.updateMany({
    where: { id: booking.id, status: booking.status },
    data: { status: "cancelled", slotId: null },
  });
  if (count === 0) throw new Forbidden("This session changed while you were looking. Refresh and try again.");

  await prisma.notification.create({
    data: {
      userId: booking.advisor.userId,
      actorId: user.id,
      kind: "booking",
      title: `${booking.mentee.name} cancelled their session: ${booking.offering.title}`,
      href: "/bookings?view=mentoring",
    },
  });
}

/** After the session time, the mentor records whether it happened. */
export async function completeBooking(input: { bookingId: string; outcome: string }): Promise<void> {
  const user = await requireUser();
  const outcome = input.outcome === "no_show" ? "no_show" : "completed";
  const booking = await loadBooking(input.bookingId);

  if (booking.advisor.userId !== user.id) throw new Forbidden("Only the mentor can mark this session.");
  if (booking.status !== "confirmed") throw new Forbidden("Only confirmed sessions can be marked.");
  if (booking.startsAt > new Date()) throw new Forbidden("You can mark the session once it has started.");

  const { count } = await prisma.booking.updateMany({
    where: { id: booking.id, status: "confirmed" },
    data: { status: outcome },
  });
  if (count === 0) throw new Forbidden("This session has already been marked.");

  if (outcome === "completed") {
    await prisma.notification.create({
      data: {
        userId: booking.menteeId,
        actorId: user.id,
        kind: "booking",
        title: `How was your session with ${booking.advisor.user.name}? Leave a short review.`,
        href: "/bookings",
      },
    });
  }
}

const reviewInput = z.object({
  bookingId: z.string().min(1, "That booking no longer exists."),
  rating: z.coerce
    .number({ error: "Choose a rating from 1 to 5." })
    .int("Choose a rating from 1 to 5.")
    .min(1, "Choose a rating from 1 to 5.")
    .max(5, "Choose a rating from 1 to 5."),
  body: z
    .string()
    .trim()
    .min(1, "Write a sentence or two about the session.")
    .max(1000, "Keep the review under 1,000 characters."),
});

/** One review per booking, by the mentee, only for a session the mentor marked completed. */
export async function createReview(raw: { bookingId: unknown; rating: unknown; body: unknown }): Promise<void> {
  const user = await requireUser();
  const input = reviewInput.parse({ bookingId: raw.bookingId ?? "", rating: raw.rating ?? "", body: raw.body ?? "" });
  const booking = await loadBooking(input.bookingId);

  if (booking.menteeId !== user.id) throw new Forbidden("Only the person who booked can review this session.");
  if (booking.status !== "completed") throw new Forbidden("You can review a session once it has been completed.");
  if (booking.review) throw new Forbidden("You've already reviewed this session.");

  try {
    await prisma.$transaction(async (tx) => {
      await tx.review.create({
        data: {
          bookingId: booking.id,
          advisorId: booking.advisorId,
          authorId: user.id,
          rating: input.rating,
          body: input.body,
        },
      });

      // Recompute from the rows rather than incrementing a running average.
      const agg = await tx.review.aggregate({
        where: { advisorId: booking.advisorId },
        _avg: { rating: true },
        _count: true,
      });
      await tx.advisorProfile.update({
        where: { id: booking.advisorId },
        data: { ratingAvg: agg._avg.rating ?? 0, reviewCount: agg._count },
      });
    });
  } catch (e) {
    if (isUniqueViolation(e)) throw new Forbidden("You've already reviewed this session.");
    throw e;
  }
}
