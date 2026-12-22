import "server-only";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/app/generated/prisma/client";
import { formatMoney, parseCurrency, type Currency } from "@/lib/money";
import { TIERS, parseMinTier, tierAtLeast, type TierId } from "@/lib/membership/tiers";
import { getCurrentUser, requireStaff, requireUser, Forbidden, UpgradeRequired } from "./auth";
import { claimUpload, UploadRejected } from "./uploads";
import { stopMastermindBilling, syncGroupCount } from "./billing";
import { toAuthor, toTag, type AuthorDTO, type TagDTO } from "./dto";

// ---------------------------------------------------------------------------
// Private Masterminds — the one place where a missing check is a paid-content
// leak rather than a cosmetic bug.
//
// Lifecycle: a member starts one (pending_review) → Founda staff approve
// (active) or decline. The organiser sets the price: free, one-time or monthly,
// paid through Stripe Connect (lib/data/billing.ts). Joining is open, or by
// request when the organiser wants to approve each member.
//
// Membership row status: requested → approved (paid groups, awaiting payment)
// → active; past_due / cancelled come from Stripe, declined from the organiser.
// Only "active" opens the room; owners and moderators always can.
//
// Public: title, description, organiser, price, member count.
// Gated:  every GroupPost and GroupComment.
// ---------------------------------------------------------------------------

type Role = "owner" | "moderator" | "member";

export type GroupSummaryDTO = {
  slug: string;
  title: string;
  description: string;
  industry: string;
  coverImage: string | null;
  color: string;
  owner: AuthorDTO;
  priceCents: number;
  currency: Currency;
  /** "Free", "$49 a month", "CA$300 once". */
  priceLabel: string;
  billingPeriod: "monthly" | "one_time";
  joinMode: "open" | "request";
  status: string;
  minTier: TierId;
  minTierName: string;
  viewerMeetsTier: boolean;
  memberCount: number;
  memberLimit: number;
  isFull: boolean;
  tags: TagDTO[];
  viewerRole: Role | null;
  /** The viewer's membership row status, if any. */
  viewerStatus: string | null;
  /** True when the viewer can read and post inside. */
  viewerIsMember: boolean;
};

export type GroupPostDTO = {
  id: string;
  title: string | null;
  body: string;
  isPinned: boolean;
  createdAt: Date;
  author: AuthorDTO;
  viewerCanDelete: boolean;
  comments: { id: string; body: string; createdAt: Date; author: AuthorDTO }[];
};

const authorSelect = { slug: true, name: true, headline: true, image: true, color: true } as const;

const summarySelect = {
  id: true,
  slug: true,
  title: true,
  description: true,
  industry: true,
  coverImage: true,
  color: true,
  priceCents: true,
  currency: true,
  billingPeriod: true,
  joinMode: true,
  status: true,
  minTier: true,
  memberLimit: true,
  owner: { select: authorSelect },
  tags: { select: { tag: { select: { name: true, slug: true, kind: true, color: true } } } },
  _count: { select: { memberships: { where: { status: { in: ["active", "past_due"] } } } } },
} satisfies Prisma.GroupSelect;

type SummaryRow = {
  slug: string;
  title: string;
  description: string;
  industry: string;
  coverImage: string | null;
  color: string;
  priceCents: number;
  currency: string;
  billingPeriod: string;
  joinMode: string;
  status: string;
  minTier: string;
  memberLimit: number;
  owner: { slug: string; name: string; headline: string | null; image: string | null; color: string };
  tags: { tag: { name: string; slug: string; kind: string; color: string } }[];
  _count: { memberships: number };
};

export function priceLabel(cents: number, currency: string, period: string) {
  if (cents <= 0) return "Free";
  return `${formatMoney(cents, parseCurrency(currency))} ${period === "one_time" ? "once" : "a month"}`;
}

function toSummary(g: SummaryRow, viewer: { role: Role; status: string } | null, viewerTier: TierId | null): GroupSummaryDTO {
  const memberCount = g._count.memberships;
  const minTier = parseMinTier(g.minTier);
  const viewerMeetsTier = viewerTier !== null && tierAtLeast(viewerTier, minTier);
  const runsGroup = viewer?.role === "owner" || viewer?.role === "moderator";
  return {
    slug: g.slug,
    title: g.title,
    description: g.description,
    industry: g.industry,
    coverImage: g.coverImage,
    color: g.color,
    owner: toAuthor(g.owner),
    priceCents: g.priceCents,
    currency: parseCurrency(g.currency),
    priceLabel: priceLabel(g.priceCents, g.currency, g.billingPeriod),
    billingPeriod: g.billingPeriod === "one_time" ? "one_time" : "monthly",
    joinMode: g.joinMode === "request" ? "request" : "open",
    status: g.status,
    minTier,
    minTierName: TIERS[minTier].name,
    viewerMeetsTier,
    memberCount,
    memberLimit: g.memberLimit,
    isFull: memberCount >= g.memberLimit,
    tags: g.tags.map((t) => toTag(t.tag)),
    viewerRole: viewer?.role ?? null,
    viewerStatus: viewer?.status ?? null,
    // Mirrors requireMembership exactly: the UI must never offer a room the DAL would refuse.
    viewerIsMember: !!viewer && (runsGroup || (viewer.status === "active" && viewerMeetsTier)),
  };
}

async function viewerRows(groupIds: string[]): Promise<{ tier: TierId | null; rows: Map<string, { role: Role; status: string }> }> {
  const viewer = await getCurrentUser();
  if (!viewer || groupIds.length === 0) return { tier: viewer?.tier ?? null, rows: new Map() };
  const rows = await prisma.groupMembership.findMany({
    where: { userId: viewer.id, groupId: { in: groupIds } },
    select: { role: true, status: true, groupId: true },
  });
  return { tier: viewer.tier, rows: new Map(rows.map((r) => [r.groupId, { role: r.role as Role, status: r.status }])) };
}

async function summaries(where: object, orderBy: object | object[]): Promise<GroupSummaryDTO[]> {
  const groups = await prisma.group.findMany({ where, orderBy, select: summarySelect });
  const { tier, rows } = await viewerRows(groups.map((g) => g.id));
  return groups.map((g) => toSummary(g, rows.get(g.id) ?? null, tier));
}

/** The directory. Unlisted, pending, declined and suspended masterminds never appear. */
export async function getGroups(): Promise<GroupSummaryDTO[]> {
  return summaries({ visibility: "listed", status: "active" }, [{ memberCount: "desc" }, { createdAt: "desc" }]);
}

/** Masterminds the viewer is in, runs, or has asked to join (including ones awaiting review). */
export async function getMyGroups(): Promise<GroupSummaryDTO[]> {
  const user = await requireUser();
  return summaries(
    {
      memberships: { some: { userId: user.id, status: { in: ["active", "past_due", "requested", "approved"] } } },
      OR: [{ status: "active" }, { ownerId: user.id }],
    },
    { createdAt: "desc" },
  );
}

/**
 * The public sales page. Pending or declined masterminds are visible only to
 * their organiser and staff. Never carries a post.
 */
export async function getGroupOverview(slug: string): Promise<GroupSummaryDTO | null> {
  const group = await prisma.group.findUnique({ where: { slug }, select: { ...summarySelect, ownerId: true } });
  if (!group || group.status === "suspended") return null;
  if (group.status !== "active") {
    const viewer = await getCurrentUser();
    if (!viewer || (viewer.id !== group.ownerId && !viewer.isStaff)) return null;
  }
  const { tier, rows } = await viewerRows([group.id]);
  return toSummary(group, rows.get(group.id) ?? null, tier);
}

/** Members-only feed. Throws Forbidden for anyone who isn't inside. */
export async function getGroupFeed(slug: string): Promise<GroupPostDTO[]> {
  const membership = await requireMembership(slug);
  const posts = await prisma.groupPost.findMany({
    where: { groupId: membership.groupId },
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    take: 100,
    select: {
      id: true,
      title: true,
      body: true,
      isPinned: true,
      createdAt: true,
      authorId: true,
      author: { select: authorSelect },
      comments: { orderBy: { createdAt: "asc" }, select: { id: true, body: true, createdAt: true, author: { select: authorSelect } } },
    },
  });
  const canModerate = membership.role !== "member";
  return posts.map((p) => ({
    id: p.id,
    title: p.title,
    body: p.body,
    isPinned: p.isPinned,
    createdAt: p.createdAt,
    author: toAuthor(p.author),
    viewerCanDelete: canModerate || p.authorId === membership.userId,
    comments: p.comments.map((c) => ({ id: c.id, body: c.body, createdAt: c.createdAt, author: toAuthor(c.author) })),
  }));
}

/** The single gate for reading or writing inside a mastermind. */
async function requireMembership(slug: string): Promise<{ groupId: string; userId: string; role: Role }> {
  const user = await requireUser();
  const membership = await prisma.groupMembership.findFirst({
    where: { group: { slug }, userId: user.id },
    select: { role: true, status: true, groupId: true, group: { select: { minTier: true, status: true } } },
  });
  const role = membership?.role as Role | undefined;
  const runsGroup = role === "owner" || role === "moderator";
  if (!membership || (!runsGroup && (membership.status !== "active" || membership.group.status !== "active"))) {
    throw new Forbidden("Join this mastermind to see what's inside.");
  }
  const minTier = parseMinTier(membership.group.minTier);
  if (!runsGroup && !tierAtLeast(user.tier, minTier)) {
    throw new UpgradeRequired(minTier, `This group is included with ${TIERS[minTier].name}.`);
  }
  return { groupId: membership.groupId, userId: user.id, role: role! };
}

async function requireOrganiser(slug: string) {
  const user = await requireUser();
  const group = await prisma.group.findUnique({ where: { slug }, select: { id: true, slug: true, title: true, ownerId: true, priceCents: true, status: true } });
  if (!group) throw new Forbidden("That mastermind no longer exists.");
  const row = await prisma.groupMembership.findUnique({ where: { groupId_userId: { groupId: group.id, userId: user.id } }, select: { role: true } });
  if (group.ownerId !== user.id && row?.role !== "moderator") throw new Forbidden("Only the organiser can do that.");
  return { user, group };
}

async function notify(userId: string, title: string, href: string, actorId?: string) {
  await prisma.notification.create({ data: { userId, actorId, kind: "group", title, href } });
}

// ---------------------------------------------------------------------------
// Joining and leaving
// ---------------------------------------------------------------------------

export type JoinOutcome = "joined" | "requested" | "checkout";

/**
 * The member's "Join" button. Free + open joins now; request-only groups record
 * a request for the organiser; paid groups answer "checkout" and the caller
 * sends the member to startMastermindCheckout.
 */
export async function joinGroup(slug: string, note?: string): Promise<JoinOutcome> {
  const user = await requireUser();
  const group = await prisma.group.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      title: true,
      status: true,
      ownerId: true,
      priceCents: true,
      minTier: true,
      joinMode: true,
      memberLimit: true,
      _count: { select: { memberships: { where: { status: { in: ["active", "past_due"] } } } } },
    },
  });
  if (!group || group.status !== "active") throw new Forbidden("That mastermind isn't open right now.");
  const minTier = parseMinTier(group.minTier);
  if (!tierAtLeast(user.tier, minTier)) throw new UpgradeRequired(minTier, `This group is included with ${TIERS[minTier].name}.`);

  const existing = await prisma.groupMembership.findUnique({ where: { groupId_userId: { groupId: group.id, userId: user.id } } });
  if (existing?.status === "active" || existing?.status === "past_due") return "joined";
  if (existing?.status === "requested") return "requested";
  if (existing?.status === "approved") return group.priceCents > 0 ? "checkout" : "joined";
  if (existing?.status === "declined") throw new Forbidden("The organiser isn't taking you on for this one. Try another mastermind.");
  if (group._count.memberships >= group.memberLimit) throw new Forbidden("This mastermind is full.");

  if (group.joinMode === "request") {
    const text = (note ?? "").trim().slice(0, 600);
    if (text.length < 20) throw new Forbidden("Tell the organiser a little about you and what you're working on (a sentence or two).");
    await prisma.groupMembership.upsert({
      where: { groupId_userId: { groupId: group.id, userId: user.id } },
      create: { groupId: group.id, userId: user.id, role: "member", status: "requested", requestNote: text },
      update: { status: "requested", requestNote: text },
    });
    await notify(group.ownerId, `${user.name} asked to join ${group.title}`, `/groups/${group.slug}/manage`, user.id);
    return "requested";
  }
  if (group.priceCents > 0) return "checkout";

  await prisma.groupMembership.upsert({
    where: { groupId_userId: { groupId: group.id, userId: user.id } },
    create: { groupId: group.id, userId: user.id, role: "member", status: "active" },
    update: { status: "active" },
  });
  await syncGroupCount(group.id);
  return "joined";
}

/** Organiser decision on a join request. */
export async function respondToJoinRequest(slug: string, memberSlug: string, approve: boolean): Promise<void> {
  const { user, group } = await requireOrganiser(slug);
  const member = await prisma.user.findUnique({ where: { slug: memberSlug }, select: { id: true } });
  if (!member) throw new Forbidden("That member no longer exists.");
  const row = await prisma.groupMembership.findUnique({ where: { groupId_userId: { groupId: group.id, userId: member.id } } });
  if (!row || row.status !== "requested") throw new Forbidden("That request was already answered.");

  if (!approve) {
    await prisma.groupMembership.update({ where: { id: row.id }, data: { status: "declined" } });
    return; // declines are not announced
  }
  const paid = group.priceCents > 0;
  await prisma.groupMembership.update({ where: { id: row.id }, data: { status: paid ? "approved" : "active" } });
  if (!paid) await syncGroupCount(group.id);
  await notify(
    member.id,
    paid ? `You're approved for ${group.title}. Complete payment to join.` : `You're in: ${group.title}`,
    `/groups/${group.slug}`,
    user.id,
  );
}

export async function leaveGroup(slug: string): Promise<"left" | "ends_at_period_end"> {
  const user = await requireUser();
  const row = await prisma.groupMembership.findFirst({ where: { group: { slug }, userId: user.id }, select: { id: true, role: true, groupId: true, subscriptionRef: true } });
  if (!row) return "left";
  if (row.role === "owner") throw new Forbidden("You run this mastermind. Write to the Founda team to hand it over or close it.");

  // Monthly paid seats stop billing and close when the paid month ends (Stripe tells us).
  const billing = await stopMastermindBilling(row.subscriptionRef);
  if (billing === "ends_at_period_end") return "ends_at_period_end";

  await prisma.groupMembership.update({ where: { id: row.id }, data: { status: "cancelled" } });
  await syncGroupCount(row.groupId);
  return "left";
}

// ---------------------------------------------------------------------------
// Posts
// ---------------------------------------------------------------------------

const PostInput = z.object({
  title: z.string().trim().max(160).optional(),
  body: z.string().trim().min(1, "Write something first.").max(5000, "Posts are limited to 5,000 characters."),
});

export async function createGroupPost(input: { groupSlug: string; title?: string; body: string }): Promise<void> {
  const membership = await requireMembership(input.groupSlug);
  const data = PostInput.parse({ title: input.title, body: input.body });
  await prisma.groupPost.create({ data: { groupId: membership.groupId, authorId: membership.userId, title: data.title || null, body: data.body } });
}

export async function createGroupComment(input: { groupSlug: string; postId: string; body: string }): Promise<void> {
  const membership = await requireMembership(input.groupSlug);
  const body = z.string().trim().min(1, "Write a reply first.").max(2000).parse(input.body);
  // The post must be in this group: otherwise a member of any group could reply anywhere by id.
  const post = await prisma.groupPost.findUnique({ where: { id: input.postId }, select: { id: true, groupId: true } });
  if (!post || post.groupId !== membership.groupId) throw new Forbidden("That post is not in this mastermind.");
  await prisma.groupComment.create({ data: { postId: post.id, authorId: membership.userId, body } });
}

export async function deleteGroupPost(input: { groupSlug: string; postId: string }): Promise<void> {
  const membership = await requireMembership(input.groupSlug);
  const post = await prisma.groupPost.findUnique({ where: { id: input.postId }, select: { id: true, groupId: true, authorId: true } });
  if (!post || post.groupId !== membership.groupId) throw new Forbidden("That post is not in this mastermind.");
  if (post.authorId !== membership.userId && membership.role === "member") throw new Forbidden("You can only delete your own posts.");
  await prisma.groupPost.delete({ where: { id: post.id } });
}

export async function setPinned(input: { groupSlug: string; postId: string; pinned: boolean }): Promise<void> {
  const membership = await requireMembership(input.groupSlug);
  if (membership.role === "member") throw new Forbidden("Only the organiser can pin posts.");
  await prisma.groupPost.updateMany({ where: { id: input.postId, groupId: membership.groupId }, data: { isPinned: input.pinned } });
}

// ---------------------------------------------------------------------------
// Organisers: start and manage a mastermind
// ---------------------------------------------------------------------------

export const INDUSTRIES = ["SaaS", "AI", "Fintech", "Health", "Climate", "Consumer", "Marketplaces", "Hardware", "Services", "General"] as const;

const MastermindInput = z.object({
  title: z.string().trim().min(6, "Give it a name of at least 6 characters.").max(80),
  description: z
    .string()
    .trim()
    .min(120, "Describe who it's for, how often you meet and what members get (120 characters or more).")
    .max(2000),
  industry: z.enum(INDUSTRIES),
  pricing: z.enum(["free", "one_time", "monthly"]),
  price: z.coerce.number().min(0).max(5000).optional(),
  currency: z.enum(["usd", "cad"]),
  joinMode: z.enum(["open", "request"]),
  memberLimit: z.coerce.number().int().min(3, "At least 3 members.").max(200, "At most 200 members."),
  coverUploadId: z.string().max(40).optional(),
});

function priceCentsFrom(input: z.infer<typeof MastermindInput>): number {
  if (input.pricing === "free") return 0;
  const cents = Math.round((input.price ?? 0) * 100);
  if (cents < 500) throw new Forbidden("Paid masterminds cost at least 5 dollars.");
  return cents;
}

async function coverFrom(uploadId: string | undefined): Promise<string | undefined> {
  if (!uploadId) return undefined;
  try {
    return (await claimUpload(uploadId, ["cover"])).url;
  } catch (e) {
    if (e instanceof UploadRejected) throw new Forbidden(e.message);
    throw e;
  }
}

async function freeGroupSlug(title: string): Promise<string> {
  const base =
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 50) || "mastermind";
  const taken = new Set((await prisma.group.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((g) => g.slug));
  if (!taken.has(base)) return base;
  for (let n = 2; n < 1000; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

/** Submits a new mastermind for review. Paid ones need payouts set up first. */
export async function createMastermind(raw: unknown): Promise<{ slug: string }> {
  const user = await requireUser();
  const input = MastermindInput.parse(raw);
  const priceCents = priceCentsFrom(input);
  if (priceCents > 0) {
    const me = await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { payoutsReady: true } });
    if (!me.payoutsReady) throw new Forbidden("Set up payouts first so members' payments can reach you.");
  }
  const pending = await prisma.group.count({ where: { ownerId: user.id, status: "pending_review" } });
  if (pending >= 2) throw new Forbidden("You already have masterminds waiting for review. We'll get back to you soon.");

  const slug = await freeGroupSlug(input.title);
  const coverImage = await coverFrom(input.coverUploadId);
  const group = await prisma.group.create({
    data: {
      slug,
      title: input.title,
      description: input.description,
      industry: input.industry,
      coverImage,
      ownerId: user.id,
      priceCents,
      currency: input.currency,
      billingPeriod: input.pricing === "one_time" ? "one_time" : "monthly",
      joinMode: input.joinMode,
      memberLimit: input.memberLimit,
      minTier: "free",
      status: "pending_review",
      memberships: { create: { userId: user.id, role: "owner", status: "active" } },
    },
  });
  await syncGroupCount(group.id);
  const staff = await prisma.user.findMany({ where: { isStaff: true }, select: { id: true } });
  await prisma.notification.createMany({
    data: staff.map((s) => ({ userId: s.id, actorId: user.id, kind: "group", title: `New mastermind to review: ${input.title}`, href: "/admin/masterminds" })),
  });
  return { slug: group.slug };
}

const UpdateInput = MastermindInput.omit({ pricing: true, price: true, currency: true }).partial({ coverUploadId: true });

/** Organiser edits. Price is fixed once set: paying members signed up for it. */
export async function updateMastermind(slug: string, raw: unknown): Promise<void> {
  const { group } = await requireOrganiser(slug);
  const input = UpdateInput.parse(raw);
  const count = await prisma.groupMembership.count({ where: { groupId: group.id, status: { in: ["active", "past_due"] } } });
  if (input.memberLimit < count) throw new Forbidden(`There are already ${count} members; the limit can't go below that.`);
  const coverImage = await coverFrom(input.coverUploadId);
  await prisma.group.update({
    where: { id: group.id },
    data: {
      title: input.title,
      description: input.description,
      industry: input.industry,
      joinMode: input.joinMode,
      memberLimit: input.memberLimit,
      ...(coverImage ? { coverImage } : {}),
    },
  });
}

export type ManageDTO = {
  group: GroupSummaryDTO;
  requests: { member: AuthorDTO; note: string | null; at: Date }[];
  members: { member: AuthorDTO; role: Role; status: string; joinedAt: Date }[];
  payoutsReady: boolean;
  reviewNote: string | null;
};

export async function getManageView(slug: string): Promise<ManageDTO> {
  const { user, group } = await requireOrganiser(slug);
  const overview = await getGroupOverview(slug);
  if (!overview) throw new Forbidden("That mastermind no longer exists.");
  const [rows, me, full] = await Promise.all([
    prisma.groupMembership.findMany({
      where: { groupId: group.id, status: { in: ["requested", "approved", "active", "past_due"] } },
      orderBy: { joinedAt: "asc" },
      select: { role: true, status: true, requestNote: true, joinedAt: true, user: { select: authorSelect } },
    }),
    prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { payoutsReady: true } }),
    prisma.group.findUniqueOrThrow({ where: { id: group.id }, select: { reviewNote: true } }),
  ]);
  return {
    group: overview,
    requests: rows.filter((r) => r.status === "requested").map((r) => ({ member: toAuthor(r.user), note: r.requestNote, at: r.joinedAt })),
    members: rows
      .filter((r) => r.status !== "requested")
      .map((r) => ({ member: toAuthor(r.user), role: r.role as Role, status: r.status, joinedAt: r.joinedAt })),
    payoutsReady: me.payoutsReady,
    reviewNote: full.reviewNote,
  };
}

// ---------------------------------------------------------------------------
// Staff review
// ---------------------------------------------------------------------------

export type ReviewItemDTO = GroupSummaryDTO & { id: string; createdAt: Date; reviewNote: string | null; payoutsReady: boolean; feePercent: number };

export async function getReviewQueue(): Promise<{ pending: ReviewItemDTO[]; recent: ReviewItemDTO[] }> {
  await requireStaff();
  const rows = await prisma.group.findMany({
    where: { status: { in: ["pending_review", "active", "declined", "suspended"] } },
    orderBy: { createdAt: "desc" },
    take: 60,
    select: { ...summarySelect, createdAt: true, reviewNote: true, feePercent: true, owner: { select: { ...authorSelect, payoutsReady: true } } },
  });
  const items = rows.map((g) => ({
    ...toSummary(g, null, null),
    id: g.id,
    createdAt: g.createdAt,
    reviewNote: g.reviewNote,
    payoutsReady: g.owner.payoutsReady,
    feePercent: g.feePercent,
  }));
  return { pending: items.filter((i) => i.status === "pending_review"), recent: items.filter((i) => i.status !== "pending_review").slice(0, 30) };
}

const ReviewInput = z.object({
  id: z.string().min(1),
  decision: z.enum(["approve", "decline", "suspend", "restore"]),
  note: z.string().trim().max(600).optional(),
  feePercent: z.coerce.number().int().min(0).max(50).optional(),
});

export async function reviewMastermind(raw: unknown): Promise<void> {
  const staff = await requireStaff();
  const input = ReviewInput.parse(raw);
  const group = await prisma.group.findUnique({ where: { id: input.id }, select: { id: true, slug: true, title: true, status: true, ownerId: true } });
  if (!group) throw new Forbidden("That mastermind no longer exists.");

  const next = { approve: "active", decline: "declined", suspend: "suspended", restore: "active" }[input.decision];
  if (input.decision === "approve" && group.status !== "pending_review") throw new Forbidden("This one was already reviewed.");
  if (input.decision === "decline" && !input.note) throw new Forbidden("Add a short note so the organiser knows why.");

  await prisma.group.update({
    where: { id: group.id },
    data: {
      status: next,
      reviewNote: input.note || null,
      reviewedAt: new Date(),
      ...(input.feePercent !== undefined ? { feePercent: input.feePercent } : {}),
    },
  });
  if (input.decision === "approve") await notify(group.ownerId, `${group.title} is live. Members can find it and join now.`, `/groups/${group.slug}`, staff.id);
  if (input.decision === "decline") await notify(group.ownerId, `Update on ${group.title}: it wasn't approved this time.`, `/groups/${group.slug}/manage`, staff.id);
}
