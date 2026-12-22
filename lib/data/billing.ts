import "server-only";

import type Stripe from "stripe";
import { prisma } from "@/lib/prisma";
import { billingMode } from "@/lib/billing";
import { stripe, siteUrl, taxEnabled } from "@/lib/stripe";
import { parseCurrency } from "@/lib/money";
import {
  TIERS,
  effectiveTier,
  isTierId,
  lookupKey,
  parseLookupKey,
  parseMinTier,
  tierAtLeast,
  type BillingInterval,
} from "@/lib/membership/tiers";
import { Forbidden, UpgradeRequired, requireUser, type SessionUser } from "./auth";

// ---------------------------------------------------------------------------
// Billing: every flow that takes money, in one place.
//
//   membership  — Founda plans. Stripe Checkout (subscription) + Billing Portal.
//   mastermind  — organiser-priced groups, paid to the organiser through Stripe
//                 Connect (destination charges) with Founda's fee taken at
//                 checkout. Monthly = subscription, one-time = payment.
//   course      — one-time purchase of a single course.
//
// Access is only ever granted by the webhook (handleStripeEvent), never by the
// browser coming back from Checkout: the return URL can be opened by anyone.
//
// billingMode() "preview" (local development without Stripe keys) grants access
// immediately with no charge so every flow can be tried end to end. It can't
// switch on in production without someone setting BILLING_MODE=preview.
// ---------------------------------------------------------------------------

export class BillingUnavailable extends Forbidden {
  constructor() {
    super("Payments open soon. Nothing has been charged.");
    this.name = "BillingUnavailable";
  }
}

function requireBilling() {
  const mode = billingMode();
  if (mode === "disabled") throw new BillingUnavailable();
  return mode;
}

async function notify(userId: string, title: string, href: string, kind = "billing", actorId?: string) {
  await prisma.notification.create({ data: { userId, actorId, kind, title, href } });
}

/** The member's Stripe customer, created on first checkout. */
async function customerFor(user: SessionUser): Promise<string> {
  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { stripeCustomerId: true, email: true } });
  if (row.stripeCustomerId) return row.stripeCustomerId;
  const customer = await stripe().customers.create(
    { email: row.email ?? undefined, name: user.name, metadata: { userId: user.id } },
    { idempotencyKey: `customer-${user.id}` },
  );
  // Two tabs racing: keep whichever was saved first.
  const saved = await prisma.user.updateMany({ where: { id: user.id, stripeCustomerId: null }, data: { stripeCustomerId: customer.id } });
  if (saved.count === 0) {
    const again = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { stripeCustomerId: true } });
    return again.stripeCustomerId!;
  }
  return customer.id;
}

const priceCache = new Map<string, string>();

async function planPrice(key: string): Promise<string> {
  const hit = priceCache.get(key);
  if (hit) return hit;
  const { data } = await stripe().prices.list({ lookup_keys: [key], active: true, limit: 1 });
  if (!data[0]) throw new Error(`No Stripe price with lookup key ${key}. Run npm run stripe:setup.`);
  priceCache.set(key, data[0].id);
  return data[0].id;
}

const taxParams = () =>
  taxEnabled() ? ({ automatic_tax: { enabled: true }, customer_update: { address: "auto" as const } } as const) : {};

// ---------------------------------------------------------------------------
// Membership
// ---------------------------------------------------------------------------

/** Returns where to send the member: Stripe Checkout, the billing portal, or back to /membership. */
export async function startMembershipCheckout(input: { tier: string; interval: string; currency: string }): Promise<{ url: string }> {
  const user = await requireUser();
  if (!isTierId(input.tier)) throw new Error("Unknown plan.");
  const tier = input.tier;
  const def = TIERS[tier];
  if (!def.listed || def.motion !== "self_serve" || !def.prices) throw new Forbidden(`${def.name} isn't available to buy.`);
  const interval: BillingInterval = input.interval === "annual" ? "annual" : "monthly";
  const currency = parseCurrency(input.currency);
  const mode = requireBilling();

  const current = await prisma.membershipSubscription.findUnique({ where: { userId: user.id } });

  if (mode === "preview") {
    const end = new Date();
    if (interval === "annual") end.setFullYear(end.getFullYear() + 1);
    else end.setMonth(end.getMonth() + 1);
    const data = { tier, interval, currency, status: "active", currentPeriodEnd: end, cancelAtPeriodEnd: false, provider: "preview", providerRef: null };
    await prisma.membershipSubscription.upsert({ where: { userId: user.id }, create: { userId: user.id, ...data }, update: data });
    await notify(user.id, `Welcome to ${def.name}`, "/membership");
    return { url: "/membership?checkout=success" };
  }

  // Already paying through Stripe: plan changes happen in the billing portal,
  // which prorates correctly and keeps one subscription per member.
  if (current?.provider === "stripe" && effectiveTier(current) !== "free") return openBillingPortal();

  const site = await siteUrl();
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer: await customerFor(user),
    client_reference_id: user.id,
    line_items: [{ price: await planPrice(lookupKey(tier, interval, currency)), quantity: 1 }],
    allow_promotion_codes: true,
    subscription_data: { metadata: { kind: "membership", userId: user.id } },
    metadata: { kind: "membership", userId: user.id },
    success_url: `${site}/membership?checkout=success`,
    cancel_url: `${site}/pricing?checkout=cancelled`,
    ...taxParams(),
  });
  if (!session.url) throw new Error("Stripe did not return a checkout link.");
  return { url: session.url };
}

/** Stripe's billing portal: change plan, update card, cancel, download invoices. */
export async function openBillingPortal(): Promise<{ url: string }> {
  const user = await requireUser();
  const mode = requireBilling();
  if (mode === "preview") return { url: "/membership" };
  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { stripeCustomerId: true } });
  if (!row.stripeCustomerId) throw new Forbidden("There's no billing account yet. Choose a plan first.");
  const portal = await stripe().billingPortal.sessions.create({
    customer: row.stripeCustomerId,
    return_url: `${await siteUrl()}/membership`,
    ...(process.env.STRIPE_PORTAL_CONFIGURATION ? { configuration: process.env.STRIPE_PORTAL_CONFIGURATION } : {}),
  });
  return { url: portal.url };
}

/** Preview-mode cancel and resume. With Stripe, both happen in the billing portal. */
export async function setPreviewCancel(cancel: boolean): Promise<void> {
  const user = await requireUser();
  const sub = await prisma.membershipSubscription.findUnique({ where: { userId: user.id } });
  if (!sub || effectiveTier(sub) === "free") throw new Error("You don't have an active membership.");
  if (sub.provider === "stripe") throw new Forbidden("Manage this membership from the billing page.");
  await prisma.membershipSubscription.update({ where: { id: sub.id }, data: { cancelAtPeriodEnd: cancel } });
}

// ---------------------------------------------------------------------------
// Courses
// ---------------------------------------------------------------------------

/** One-time purchase of a course. Free or plan-included courses never come here. */
export async function startCourseCheckout(slug: string): Promise<{ url: string }> {
  const user = await requireUser();
  const course = await prisma.course.findUnique({
    where: { slug },
    select: { id: true, slug: true, title: true, summary: true, priceCents: true, currency: true, minTier: true, isPublished: true },
  });
  if (!course || !course.isPublished) throw new Error("That course isn't available.");
  if (tierAtLeast(user.tier, parseMinTier(course.minTier))) throw new Forbidden("This course is already included in your plan.");
  if (course.priceCents <= 0) throw new UpgradeRequired(parseMinTier(course.minTier), `This course is included with ${TIERS[parseMinTier(course.minTier)].name}.`);
  const owned = await prisma.enrollment.findUnique({ where: { courseId_userId: { courseId: course.id, userId: user.id } } });
  // A progress row from a course the member's old plan included isn't a purchase.
  if (owned?.orderRef && owned.status !== "refunded") return { url: `/training/${course.slug}` };

  const mode = requireBilling();
  if (mode === "preview") {
    await grantCourse(user.id, course.id, "preview");
    return { url: `/training/${course.slug}?checkout=success` };
  }

  const site = await siteUrl();
  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    customer: await customerFor(user),
    client_reference_id: user.id,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: parseCurrency(course.currency),
          unit_amount: course.priceCents,
          product_data: { name: course.title, description: course.summary.slice(0, 300) || undefined },
        },
      },
    ],
    metadata: { kind: "course", userId: user.id, courseId: course.id },
    payment_intent_data: { metadata: { kind: "course", userId: user.id, courseId: course.id } },
    success_url: `${site}/training/${course.slug}?checkout=success`,
    cancel_url: `${site}/training/${course.slug}`,
    ...taxParams(),
  });
  if (!session.url) throw new Error("Stripe did not return a checkout link.");
  return { url: session.url };
}

async function grantCourse(userId: string, courseId: string, orderRef: string) {
  await prisma.enrollment.upsert({
    where: { courseId_userId: { courseId, userId } },
    create: { courseId, userId, status: "active", orderRef },
    update: { status: "active", orderRef },
  });
}

// ---------------------------------------------------------------------------
// Masterminds: organiser payouts (Stripe Connect) and member checkout
// ---------------------------------------------------------------------------

/** Starts or resumes the organiser's payout setup. Returns Stripe's onboarding link. */
export async function startPayoutSetup(country: string): Promise<{ url: string }> {
  const user = await requireUser();
  const mode = requireBilling();
  if (mode === "preview") {
    await prisma.user.update({ where: { id: user.id }, data: { payoutsReady: true } });
    return { url: "/groups/new?payouts=ready" };
  }
  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { stripeAccountId: true, email: true } });
  let account = row.stripeAccountId;
  if (!account) {
    const created = await stripe().accounts.create(
      {
        type: "express",
        country: country === "CA" ? "CA" : "US",
        email: row.email ?? undefined,
        capabilities: { card_payments: { requested: true }, transfers: { requested: true } },
        business_profile: { product_description: "Private founder mastermind group on Founda" },
        metadata: { userId: user.id },
      },
      { idempotencyKey: `connect-${user.id}` },
    );
    account = created.id;
    await prisma.user.update({ where: { id: user.id }, data: { stripeAccountId: account } });
  }
  const site = await siteUrl();
  const link = await stripe().accountLinks.create({
    account,
    type: "account_onboarding",
    refresh_url: `${site}/groups/new?payouts=retry`,
    return_url: `${site}/groups/new?payouts=returned`,
  });
  return { url: link.url };
}

/** Re-reads the organiser's Connect account (on return from onboarding). */
export async function refreshPayoutStatus(): Promise<boolean> {
  const user = await requireUser();
  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { stripeAccountId: true, payoutsReady: true } });
  if (!row.stripeAccountId || billingMode() !== "stripe") return row.payoutsReady;
  const account = await stripe().accounts.retrieve(row.stripeAccountId);
  const ready = Boolean(account.charges_enabled && account.details_submitted);
  if (ready !== row.payoutsReady) await prisma.user.update({ where: { id: user.id }, data: { payoutsReady: ready } });
  return ready;
}

/** A link to the organiser's Stripe Express dashboard (payouts, balance). */
export async function payoutDashboardLink(): Promise<{ url: string }> {
  const user = await requireUser();
  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { stripeAccountId: true } });
  if (!row.stripeAccountId || billingMode() !== "stripe") throw new Forbidden("Payouts aren't set up yet.");
  const link = await stripe().accounts.createLoginLink(row.stripeAccountId);
  return { url: link.url };
}

/**
 * Pays for a seat in a mastermind. Callers have already checked that the member
 * may join (approved request, room left); this re-checks the essentials because
 * it is the last step before money moves.
 */
export async function startMastermindCheckout(slug: string): Promise<{ url: string }> {
  const user = await requireUser();
  const group = await prisma.group.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      title: true,
      status: true,
      priceCents: true,
      currency: true,
      billingPeriod: true,
      feePercent: true,
      joinMode: true,
      memberLimit: true,
      ownerId: true,
      owner: { select: { stripeAccountId: true, payoutsReady: true } },
      _count: { select: { memberships: { where: { status: { in: ["active", "past_due"] } } } } },
    },
  });
  if (!group || group.status !== "active") throw new Forbidden("That mastermind isn't open right now.");
  if (group.priceCents <= 0) throw new Error("This mastermind is free to join.");
  if (group.ownerId === user.id) throw new Forbidden("You run this mastermind.");

  const membership = await prisma.groupMembership.findUnique({ where: { groupId_userId: { groupId: group.id, userId: user.id } } });
  if (membership?.status === "active" || membership?.status === "past_due") return { url: `/groups/${group.slug}` };
  if (group.joinMode === "request" && membership?.status !== "approved") throw new Forbidden("The organiser needs to approve your request first.");
  if (group._count.memberships >= group.memberLimit) throw new Forbidden("This mastermind is full.");

  const mode = requireBilling();
  if (mode === "preview") {
    await grantMastermind(user.id, group.id, "preview");
    return { url: `/groups/${group.slug}?checkout=success` };
  }
  if (!group.owner.stripeAccountId || !group.owner.payoutsReady) throw new Forbidden("The organiser hasn't finished setting up payouts yet.");

  const currency = parseCurrency(group.currency);
  const meta = { kind: "mastermind", userId: user.id, groupId: group.id };
  const site = await siteUrl();
  const common = {
    customer: await customerFor(user),
    client_reference_id: user.id,
    metadata: meta,
    success_url: `${site}/groups/${group.slug}?checkout=success`,
    cancel_url: `${site}/groups/${group.slug}`,
  };
  const product = { name: group.title, description: "Private mastermind on Founda" };

  const session =
    group.billingPeriod === "one_time"
      ? await stripe().checkout.sessions.create({
          ...common,
          mode: "payment",
          line_items: [{ quantity: 1, price_data: { currency, unit_amount: group.priceCents, product_data: product } }],
          payment_intent_data: {
            application_fee_amount: Math.round((group.priceCents * group.feePercent) / 100),
            transfer_data: { destination: group.owner.stripeAccountId },
            metadata: meta,
          },
        })
      : await stripe().checkout.sessions.create({
          ...common,
          mode: "subscription",
          line_items: [
            { quantity: 1, price_data: { currency, unit_amount: group.priceCents, recurring: { interval: "month" }, product_data: product } },
          ],
          subscription_data: {
            application_fee_percent: group.feePercent,
            transfer_data: { destination: group.owner.stripeAccountId },
            metadata: meta,
          },
        });
  if (!session.url) throw new Error("Stripe did not return a checkout link.");
  return { url: session.url };
}

async function grantMastermind(userId: string, groupId: string, ref: string) {
  const group = await prisma.group.findUniqueOrThrow({ where: { id: groupId }, select: { slug: true, title: true, ownerId: true } });
  await prisma.groupMembership.upsert({
    where: { groupId_userId: { groupId, userId } },
    create: { groupId, userId, role: "member", status: "active", subscriptionRef: ref },
    update: { status: "active", subscriptionRef: ref },
  });
  await syncGroupCount(groupId);
  const member = await prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
  await notify(group.ownerId, `${member?.name ?? "A member"} joined ${group.title}`, `/groups/${group.slug}`, "group", userId);
}

/** Leaving a paid monthly mastermind stops the subscription at the end of the paid month. */
export async function stopMastermindBilling(subscriptionRef: string | null): Promise<"ends_at_period_end" | "none"> {
  if (!subscriptionRef || !subscriptionRef.startsWith("sub_") || billingMode() !== "stripe") return "none";
  await stripe().subscriptions.update(subscriptionRef, { cancel_at_period_end: true });
  return "ends_at_period_end";
}

export async function syncGroupCount(groupId: string) {
  const count = await prisma.groupMembership.count({ where: { groupId, status: { in: ["active", "past_due"] } } });
  await prisma.group.update({ where: { id: groupId }, data: { memberCount: count } });
}

// ---------------------------------------------------------------------------
// Webhook
// ---------------------------------------------------------------------------

/** Handles one verified Stripe event. Safe to receive twice. */
export async function handleStripeEvent(event: Stripe.Event): Promise<void> {
  try {
    await prisma.stripeEvent.create({ data: { id: event.id, type: event.type } });
  } catch {
    return; // already handled
  }
  try {
    await dispatch(event);
  } catch (e) {
    // Let Stripe retry: forget that we saw it.
    await prisma.stripeEvent.delete({ where: { id: event.id } }).catch(() => {});
    throw e;
  }
}

async function dispatch(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      return onCheckoutCompleted(event.data.object);
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      return onSubscription(event.data.object);
    case "account.updated":
      return onAccount(event.data.object);
    case "charge.refunded":
      return onRefund(event.data.object);
  }
}

async function onCheckoutCompleted(session: Stripe.Checkout.Session) {
  if (session.payment_status !== "paid" && session.payment_status !== "no_payment_required") return; // async methods settle later
  const { kind, userId } = session.metadata ?? {};
  if (!userId) return;
  if (kind === "course" && session.metadata?.courseId) {
    const ref = typeof session.payment_intent === "string" ? session.payment_intent : session.id;
    await grantCourse(userId, session.metadata.courseId, ref);
    const course = await prisma.course.findUnique({ where: { id: session.metadata.courseId }, select: { title: true, slug: true } });
    if (course) await notify(userId, `You're enrolled in ${course.title}`, `/training/${course.slug}`, "course");
  }
  if (kind === "mastermind" && session.metadata?.groupId) {
    const ref =
      typeof session.subscription === "string" ? session.subscription : typeof session.payment_intent === "string" ? session.payment_intent : session.id;
    await grantMastermind(userId, session.metadata.groupId, ref);
  }
  // Memberships are written from customer.subscription.* events, which carry the price.
}

const SUB_STATUS: Record<string, "active" | "past_due" | "cancelled"> = {
  active: "active",
  trialing: "active",
  past_due: "past_due",
  unpaid: "past_due",
  incomplete: "past_due",
  paused: "past_due",
  canceled: "cancelled",
  incomplete_expired: "cancelled",
};

async function onSubscription(sub: Stripe.Subscription) {
  const status = SUB_STATUS[sub.status] ?? "past_due";
  const kind = sub.metadata?.kind;

  if (kind === "mastermind") {
    const groupId = sub.metadata.groupId;
    const rows = await prisma.groupMembership.updateMany({
      where: { subscriptionRef: sub.id, role: "member" },
      data: { status },
    });
    if (rows.count > 0 && groupId) await syncGroupCount(groupId);
    return;
  }

  if (kind !== "membership") return;
  const item = sub.items.data[0];
  const plan = parseLookupKey(item?.price.lookup_key);
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const owner = sub.metadata.userId
    ? await prisma.user.findUnique({ where: { id: sub.metadata.userId }, select: { id: true } })
    : await prisma.user.findUnique({ where: { stripeCustomerId: customer }, select: { id: true } });
  if (!owner || !plan) return;

  const periodEnd = new Date((item?.current_period_end ?? Math.floor(Date.now() / 1000)) * 1000);
  const existing = await prisma.membershipSubscription.findUnique({ where: { userId: owner.id } });
  // An older subscription's late event must not overwrite a newer one.
  if (existing?.providerRef && existing.providerRef !== sub.id && status === "cancelled") return;

  const data = {
    tier: plan.tier,
    interval: plan.interval,
    currency: plan.currency,
    status,
    currentPeriodEnd: periodEnd,
    cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end || sub.cancel_at),
    provider: "stripe",
    providerRef: sub.id,
  };
  await prisma.membershipSubscription.upsert({ where: { userId: owner.id }, create: { userId: owner.id, ...data }, update: data });

  const becameActive = status === "active" && (!existing || existing.providerRef !== sub.id || existing.status !== "active");
  if (becameActive) await notify(owner.id, `Welcome to ${TIERS[plan.tier].name}`, "/membership");
  if (status === "past_due" && existing?.status === "active") {
    await notify(owner.id, "Your payment didn't go through. Update your card to keep your plan.", "/membership");
  }
}

async function onAccount(account: Stripe.Account) {
  const ready = Boolean(account.charges_enabled && account.details_submitted);
  await prisma.user.updateMany({ where: { stripeAccountId: account.id }, data: { payoutsReady: ready } });
}

async function onRefund(charge: Stripe.Charge) {
  if (!charge.refunded) return; // partial refunds keep access
  const intent = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
  if (!intent) return;
  await prisma.enrollment.updateMany({ where: { orderRef: intent }, data: { status: "refunded" } });
  const seats = await prisma.groupMembership.findMany({ where: { subscriptionRef: intent }, select: { groupId: true } });
  if (seats.length) {
    await prisma.groupMembership.updateMany({ where: { subscriptionRef: intent }, data: { status: "cancelled" } });
    for (const s of seats) await syncGroupCount(s.groupId);
  }
}
