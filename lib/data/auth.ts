import "server-only";

import { cache } from "react";
import { prisma } from "@/lib/prisma";
import { createSupabaseServer } from "@/lib/supabase/server";
import { effectiveTier, tierAtLeast, TIERS, type TierId } from "@/lib/membership/tiers";

// ---------------------------------------------------------------------------
// Identity
//
// Supabase Auth owns credentials and sessions. Founda owns the member: a `User`
// row linked by `authId`. Every module in the DAL asks `getCurrentUser()` /
// `requireUser()` and gets a `SessionUser` back; nothing else reads cookies.
// ---------------------------------------------------------------------------

/** The only user shape that may cross into a client component. */
export type SessionUser = {
  id: string;
  slug: string;
  name: string;
  headline: string | null;
  role: string;
  image: string | null;
  color: string;
  timezone: string;
  isStaff: boolean;
  /** Derived from the subscription on every request — see `effectiveTier`. */
  tier: TierId;
};

const sessionInclude = {
  subscription: { select: { tier: true, status: true, currentPeriodEnd: true } },
} as const;

type UserWithSub = {
  id: string;
  slug: string;
  name: string;
  headline: string | null;
  role: string;
  image: string | null;
  color: string;
  timezone: string;
  isStaff: boolean;
  subscription: { tier: string; status: string; currentPeriodEnd: Date } | null;
};

const toSessionUser = (u: UserWithSub): SessionUser => ({
  id: u.id,
  slug: u.slug,
  name: u.name,
  headline: u.headline,
  role: u.role,
  image: u.image,
  color: u.color,
  timezone: u.timezone,
  isStaff: u.isStaff,
  tier: effectiveTier(u.subscription),
});

/** The verified Supabase identity for this request, or null. */
export const getAuthIdentity = cache(async () => {
  const supabase = await createSupabaseServer();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return {
    authId: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    metadata: (claims.user_metadata ?? {}) as Record<string, unknown>,
  };
});

/**
 * Resolves the caller once per request. `cache()` means a page, its layout, and
 * any DAL function it calls all share a single lookup — and none of them have
 * to pass the user around, which is how it leaks into client components.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const identity = await getAuthIdentity();
  if (!identity) return null;

  const user =
    (await prisma.user.findUnique({ where: { authId: identity.authId }, include: sessionInclude })) ??
    (await linkMember(identity));
  return user ? toSessionUser(user) : null;
});

// Initials colours: muted, distinct, readable with white text in both modes.
const INITIALS_COLORS = ["#4F6D7A", "#6B5B95", "#7A6A4F", "#4F7A64", "#7A4F5C", "#5B6B95", "#8A5A44", "#3F6F73"];

function slugify(name: string) {
  return (
    name
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "member"
  );
}

/**
 * First request after sign-up: attach the Supabase identity to a member row.
 *
 * An existing row with the same email (a seeded or invited person, or someone
 * who deleted and re-created their sign-in) is claimed only when Supabase says
 * the email is confirmed. Otherwise anyone could sign up with somebody else's
 * address and walk into their account. Unconfirmed sign-ups get a fresh row
 * with no email attached.
 */
async function linkMember(identity: {
  authId: string;
  email: string | null;
  metadata: Record<string, unknown>;
}): Promise<UserWithSub | null> {
  // Ask the Auth server, not the cookie, whether the email is confirmed.
  const supabase = await createSupabaseServer();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user || authData.user.id !== identity.authId) return null;
  const confirmed = !!authData.user.email_confirmed_at;
  const email = confirmed ? (authData.user.email?.toLowerCase() ?? null) : null;

  let emailForNewRow = email;
  if (email) {
    const existing = await prisma.user.findUnique({ where: { email } });
    // Staff rows are never claimed automatically, even with a confirmed email:
    // linking a staff account is a manual step. If email confirmation were ever
    // switched off in Supabase, "confirmed" would mean nothing.
    if (existing?.isStaff) {
      emailForNewRow = null;
    } else if (existing) {
      return prisma.user.update({
        where: { id: existing.id },
        data: { authId: identity.authId },
        include: sessionInclude,
      });
    }
  }

  const meta = identity.metadata;
  const name = (typeof meta.name === "string" && meta.name.trim().slice(0, 80)) || "New member";
  const role = ["Founder", "Investor", "Mentor", "Operator"].includes(meta.role as string)
    ? (meta.role as string)
    : "Founder";
  const optIn = meta.marketing_opt_in === true;
  const timezone = typeof meta.timezone === "string" && isTimeZone(meta.timezone) ? meta.timezone : undefined;

  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = await freeSlug(slugify(name), attempt);
    try {
      return await prisma.user.create({
        data: {
          authId: identity.authId,
          email: emailForNewRow,
          name,
          role,
          slug,
          color: INITIALS_COLORS[Math.abs(hash(identity.authId)) % INITIALS_COLORS.length],
          timezone,
          marketingOptIn: optIn,
          marketingOptInAt: optIn ? new Date() : null,
          marketingOptInSource: optIn ? "sign_up_form" : null,
        },
        include: sessionInclude,
      });
    } catch (e) {
      if (!isUniqueViolation(e)) throw e;
      // Two first requests raced and the other one created the row…
      const raced = await prisma.user.findUnique({ where: { authId: identity.authId }, include: sessionInclude });
      if (raced) return raced;
      // …or the slug was taken between the check and the insert: try the next.
    }
  }
  throw new Error("Could not create your member profile. Please try again.");
}

/** `base`, then `base-2`, `base-3`… the first one nobody has. */
async function freeSlug(base: string, attempt: number): Promise<string> {
  const taken = new Set(
    (await prisma.user.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((u) => u.slug),
  );
  if (attempt === 0 && !taken.has(base)) return base;
  for (let n = 2; n < 10_000; n++) {
    const candidate = `${base}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

function isUniqueViolation(e: unknown) {
  return typeof e === "object" && e !== null && (e as { code?: string }).code === "P2002";
}

function isTimeZone(tz: string) {
  try {
    new Intl.DateTimeFormat("en", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return h;
}

/** For anything that cannot render without a caller. Throws, never returns null. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw new Unauthorized();
  return user;
}

export async function requireStaff(): Promise<SessionUser> {
  const user = await requireUser();
  if (!user.isStaff) throw new Forbidden("Staff only.");
  return user;
}

/**
 * The membership gate. Every tier-locked read and mutation calls this (or
 * compares `tierAtLeast` itself) inside the DAL — never only in a page.
 */
export async function requireTier(needs: TierId, what = "this"): Promise<SessionUser> {
  const user = await requireUser();
  if (!tierAtLeast(user.tier, needs)) {
    throw new UpgradeRequired(needs, `${TIERS[needs].name} membership is required for ${what}.`);
  }
  return user;
}

// ---------------------------------------------------------------------------
// Authorization failures
//
// Thrown by the DAL, never by a page. Distinct classes so a route can tell
// "log in" apart from "you are logged in and still cannot see this".
// ---------------------------------------------------------------------------

export class Unauthorized extends Error {
  constructor(message = "You must be signed in.") {
    super(message);
    this.name = "Unauthorized";
  }
}

export class Forbidden extends Error {
  constructor(message = "You do not have access to this.") {
    super(message);
    this.name = "Forbidden";
  }
}

/** Forbidden, but fixable with money — the UI turns this into an upgrade prompt. */
export class UpgradeRequired extends Forbidden {
  constructor(
    public readonly needs: TierId,
    message: string,
  ) {
    super(message);
    this.name = "UpgradeRequired";
  }
}
