import "server-only";

import { prisma } from "@/lib/prisma";
import { billingMode, type BillingMode } from "@/lib/billing";
import { parseCurrency, type Currency } from "@/lib/money";
import { requireUser } from "./auth";
import {
  TIERS,
  effectiveTier,
  isTierId,
  type BillingInterval,
  type TierId,
} from "@/lib/membership/tiers";

// ---------------------------------------------------------------------------
// Membership — subscriptions, usage against tier limits, and the application
// pipeline for Elite / Venture Partner.
//
// Invariants:
//   1. Tier is always derived (`effectiveTier`), never stored on the user.
//   2. Nothing here grants a paid tier unless `billingMode()` says it may.
//   3. Application-only tiers need an *accepted* application before checkout.
// ---------------------------------------------------------------------------

export type MembershipDTO = {
  tier: TierId;
  subscription: {
    tier: TierId;
    interval: BillingInterval;
    status: string;
    currentPeriodEnd: Date;
    cancelAtPeriodEnd: boolean;
    provider: string;
    currency: Currency;
  } | null;
  usage: { freeSessionsThisMonth: number; freeSessionsLimit: number | null };
  applications: ApplicationDTO[];
  billingMode: BillingMode;
};

export type ApplicationDTO = {
  id: string;
  tier: TierId;
  company: string;
  website: string | null;
  stage: string;
  role: string;
  reason: string;
  status: string;
  reviewNote: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
  applicant?: { slug: string; name: string; headline: string | null; image: string | null; color: string };
};

function startOfMonth(now = new Date()): Date {
  return new Date(now.getFullYear(), now.getMonth(), 1);
}

/** Free (price = 0) sessions the user has booked this calendar month, cancellations excluded. */
/** `db` lets a caller count inside its own transaction (see createBooking). */
export async function countFreeSessionsThisMonth(
  userId: string,
  db: Pick<typeof prisma, "booking"> = prisma,
): Promise<number> {
  return db.booking.count({
    where: {
      menteeId: userId,
      status: { not: "cancelled" },
      createdAt: { gte: startOfMonth() },
      offering: { priceCents: 0 },
    },
  });
}

export async function getMyMembership(): Promise<MembershipDTO> {
  const user = await requireUser();

  const [sub, used, apps] = await Promise.all([
    prisma.membershipSubscription.findUnique({ where: { userId: user.id } }),
    countFreeSessionsThisMonth(user.id),
    prisma.membershipApplication.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  const tier = effectiveTier(sub);

  return {
    tier,
    subscription:
      sub && isTierId(sub.tier)
        ? {
            tier: sub.tier,
            interval: sub.interval === "annual" ? "annual" : "monthly",
            status: sub.status,
            currentPeriodEnd: sub.currentPeriodEnd,
            cancelAtPeriodEnd: sub.cancelAtPeriodEnd,
            provider: sub.provider,
            currency: parseCurrency(sub.currency),
          }
        : null,
    usage: {
      freeSessionsThisMonth: used,
      freeSessionsLimit: TIERS[tier].limits.freeSessionsPerMonth,
    },
    applications: apps.map(toApplication),
    billingMode: billingMode(),
  };
}

// ---------------------------------------------------------------------------

function toApplication(a: {
  id: string;
  tier: string;
  company: string;
  website: string | null;
  stage: string;
  role: string;
  reason: string;
  status: string;
  reviewNote: string | null;
  createdAt: Date;
  reviewedAt: Date | null;
}): ApplicationDTO {
  return {
    id: a.id,
    tier: isTierId(a.tier) ? a.tier : "elite",
    company: a.company,
    website: a.website,
    stage: a.stage,
    role: a.role,
    reason: a.reason,
    status: a.status,
    reviewNote: a.reviewNote,
    createdAt: a.createdAt,
    reviewedAt: a.reviewedAt,
  };
}
