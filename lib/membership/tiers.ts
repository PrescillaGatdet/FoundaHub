// Membership tiers — the single source of truth for what each plan costs and
// what it unlocks. Pure data + pure functions: safe to import from server code,
// client components, and the seed script alike.
//
// Why in code and not a table: tiers change rarely, a change needs review, and
// every gate in the DAL compares against these ids. A pricing change is a
// deploy, not a migration.
//
// Prices are in cents, in USD and CAD. Stripe holds the same amounts under
// lookup keys (founda_<tier>_<interval>_<currency>, see scripts/stripe-setup.mts);
// change both together.
//
// Only listed tiers are sold. Elite and Venture Partner stay defined (gates and
// old rows still reference them) but are hidden until Founda's programs exist.

import type { Currency } from "@/lib/money";

export const TIER_IDS = ["free", "access", "pro", "elite", "partner"] as const;
export type TierId = (typeof TIER_IDS)[number];

export type BillingInterval = "monthly" | "annual";

/** How someone gets this tier. */
export type SalesMotion =
  | "default" // everyone has it
  | "self_serve" // checkout directly
  | "application" // apply → staff accept → checkout
  | "invite"; // apply → staff accept → custom terms, no checkout

export type TierLimits = {
  /** Free (price = 0) mentor sessions per calendar month. null = unlimited. */
  freeSessionsPerMonth: number | null;
  /** AI Founder Agent messages per day. null = unlimited. */
  advisorMessagesPerDay: number | null;
};

type Prices = Record<Currency, Record<BillingInterval, number>>;

export type TierDefinition = {
  id: TierId;
  rank: number;
  name: string;
  tagline: string;
  audience: string;
  motion: SalesMotion;
  /** Shown on the pricing page and sold. */
  listed: boolean;
  /** Cents by currency and interval. null when not sold at a list price. */
  prices: Prices | null;
  limits: TierLimits;
  /** Marketing bullets, in order. Each tier lists only what it adds. */
  highlights: string[];
};

export const TIERS: Record<TierId, TierDefinition> = {
  free: {
    id: "free",
    rank: 0,
    name: "Community",
    tagline: "Everything you need to start.",
    audience: "Anyone building, or about to build, a company.",
    motion: "default",
    listed: true,
    prices: { usd: { monthly: 0, annual: 0 }, cad: { monthly: 0, annual: 0 } },
    limits: { freeSessionsPerMonth: 0, advisorMessagesPerDay: 5 },
    highlights: [
      "Founder feed, Q&A and progress updates",
      "Network and co-founder matching",
      "Live Workspace co-working rooms",
      "Public events and free courses",
      "Join any mastermind at its organiser's price",
    ],
  },
  access: {
    id: "access",
    rank: 1,
    name: "Founder Access",
    tagline: "Your seat in the founder community.",
    audience: "Early-stage founders getting going.",
    motion: "self_serve",
    listed: true,
    prices: { usd: { monthly: 3900, annual: 39000 }, cad: { monthly: 4900, annual: 49000 } },
    limits: { freeSessionsPerMonth: 1, advisorMessagesPerDay: 25 },
    highlights: [
      "1 free mentor session a month",
      "Member courses",
      "Members-only events",
      "Groups run by the Founda team",
    ],
  },
  pro: {
    id: "pro",
    rank: 2,
    name: "Founder Pro",
    tagline: "For founders actively building.",
    audience: "Founders with a product and a plan.",
    motion: "self_serve",
    listed: true,
    prices: { usd: { monthly: 12900, annual: 129000 }, cad: { monthly: 16900, annual: 169000 } },
    limits: { freeSessionsPerMonth: 4, advisorMessagesPerDay: 200 },
    highlights: [
      "4 free mentor sessions a month",
      "Every Founda course, including programs",
      "Pro events and groups",
    ],
  },
  elite: {
    id: "elite",
    rank: 3,
    name: "Founder Elite",
    tagline: "A small room of serious operators.",
    audience: "CEOs and founders scaling a real business.",
    motion: "application",
    listed: false,
    prices: { usd: { monthly: 39900, annual: 399000 }, cad: { monthly: 54900, annual: 549000 } },
    limits: { freeSessionsPerMonth: null, advisorMessagesPerDay: null },
    highlights: ["Unlimited mentor sessions"],
  },
  partner: {
    id: "partner",
    rank: 4,
    name: "Venture Partner",
    tagline: "Build companies with us.",
    audience: "Experienced operators, investors and repeat founders.",
    motion: "invite",
    listed: false,
    prices: null,
    limits: { freeSessionsPerMonth: null, advisorMessagesPerDay: null },
    highlights: [],
  },
};

export const PAID_TIERS = TIER_IDS.filter((t) => t !== "free");
export const LISTED_TIERS = TIER_IDS.filter((t) => TIERS[t].listed);

export function isTierId(value: unknown): value is TierId {
  return typeof value === "string" && (TIER_IDS as readonly string[]).includes(value);
}

/** Unknown strings fail closed to the highest tier, so a typo never opens a gate. */
export function parseMinTier(value: string): TierId {
  return isTierId(value) ? value : "partner";
}

export function tierAtLeast(has: TierId, needs: TierId): boolean {
  return TIERS[has].rank >= TIERS[needs].rank;
}

/**
 * The one definition of "what tier is this person on right now". Derived from
 * the subscription row every time — never cached on the user.
 *
 * - No row, or a cancelled/past-due row → free.
 * - Cancel-at-period-end keeps the tier until the period actually ends.
 */
export function effectiveTier(
  sub: { tier: string; status: string; currentPeriodEnd: Date } | null | undefined,
  now: Date = new Date(),
): TierId {
  if (!sub) return "free";
  if (sub.status !== "active") return "free";
  if (sub.currentPeriodEnd <= now) return "free";
  return isTierId(sub.tier) ? sub.tier : "free";
}

export function priceFor(tier: TierId, interval: BillingInterval, currency: Currency): number | null {
  return TIERS[tier].prices?.[currency][interval] ?? null;
}

/** Annual savings vs paying monthly for twelve months, in cents. */
export function annualSavings(tier: TierId, currency: Currency): number {
  const p = TIERS[tier].prices?.[currency];
  return p ? p.monthly * 12 - p.annual : 0;
}

/** Stripe price lookup key for a plan. */
export function lookupKey(tier: TierId, interval: BillingInterval, currency: Currency): string {
  return `founda_${tier}_${interval}_${currency}`;
}

export function parseLookupKey(key: string | null | undefined): { tier: TierId; interval: BillingInterval; currency: Currency } | null {
  const m = /^founda_([a-z]+)_(monthly|annual)_(usd|cad)$/.exec(key ?? "");
  if (!m || !isTierId(m[1])) return null;
  return { tier: m[1], interval: m[2] as BillingInterval, currency: m[3] as Currency };
}

// ---------------------------------------------------------------------------
// Comparison table — the matrix the pricing page renders, for listed tiers.
// Only what exists today; a feature is added here when it ships.
// ---------------------------------------------------------------------------

type Cell = boolean | string;
export type ComparisonRow = { label: string; cells: Record<TierId, Cell> };
export type ComparisonSection = { title: string; rows: ComparisonRow[] };

const row = (label: string, free: Cell, access: Cell, pro: Cell): ComparisonRow => ({
  label,
  cells: { free, access, pro, elite: pro, partner: pro },
});

export const COMPARISON: ComparisonSection[] = [
  {
    title: "Community",
    rows: [
      row("Founder feed, Q&A and updates", true, true, true),
      row("Network and co-founder matching", true, true, true),
      row("Live Workspace", true, true, true),
      row("Private masterminds", "Organiser's price", "Organiser's price", "Organiser's price"),
      row("Groups run by the Founda team", false, true, true),
    ],
  },
  {
    title: "Mentorship",
    rows: [
      row("Mentor directory", true, true, true),
      row("Free mentor sessions", false, "1 a month", "4 a month"),
    ],
  },
  {
    title: "Learning",
    rows: [
      row("Free courses", true, true, true),
      row("Member courses", false, true, true),
      row("Programs and Pro courses", false, false, true),
    ],
  },
  {
    title: "Events",
    rows: [
      row("Public events", true, true, true),
      row("Members-only events", false, true, true),
    ],
  },
];
