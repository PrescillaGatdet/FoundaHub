import "server-only";

import { prisma } from "@/lib/prisma";
import { requireUser } from "./auth";
import { toAuthor, type AuthorDTO } from "./dto";

// Following is one-way and public: who you follow decides whose posts are in
// your Following feed, nothing more. It grants no access to private content.

export type MemberCardDTO = AuthorDTO & {
  role: string;
  location: string | null;
  company: string | null;
  followerCount: number;
  isFollowing: boolean;
  followsYou: boolean;
  isMe: boolean;
};

export const NETWORK_ROLES = ["Founder", "Operator", "Investor", "Mentor"] as const;
export const NETWORK_VIEWS = ["everyone", "following", "followers"] as const;
export type NetworkView = (typeof NETWORK_VIEWS)[number];

const PAGE = 24;

export async function getNetwork(options: { q?: string; role?: string; view?: NetworkView; page?: number }) {
  const me = await requireUser();
  const q = options.q?.trim().slice(0, 80);
  const contains = q ? { contains: q, mode: "insensitive" as const } : undefined;
  const page = Math.max(0, Math.min(options.page ?? 0, 200));

  const where = {
    isStaff: false,
    ...(options.role && (NETWORK_ROLES as readonly string[]).includes(options.role) ? { role: options.role } : {}),
    ...(contains ? { OR: [{ name: contains }, { headline: contains }, { company: contains }, { location: contains }] } : {}),
    ...(options.view === "following" ? { followers: { some: { followerId: me.id } } } : {}),
    ...(options.view === "followers" ? { following: { some: { followingId: me.id } } } : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where,
      orderBy: [{ followers: { _count: "desc" } }, { createdAt: "asc" }],
      skip: page * PAGE,
      take: PAGE,
      select: {
        id: true,
        slug: true,
        name: true,
        headline: true,
        image: true,
        color: true,
        role: true,
        location: true,
        company: true,
        _count: { select: { followers: true } },
        followers: { where: { followerId: me.id }, select: { followerId: true } },
        following: { where: { followingId: me.id }, select: { followingId: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    total,
    hasMore: (page + 1) * PAGE < total,
    people: rows.map(
      (u): MemberCardDTO => ({
        ...toAuthor(u),
        role: u.role,
        location: u.location,
        company: u.company,
        followerCount: u._count.followers,
        isFollowing: u.followers.length > 0,
        followsYou: u.following.length > 0,
        isMe: u.id === me.id,
      }),
    ),
  };
}

export async function getFollowStats(slug: string) {
  const me = await requireUser();
  const u = await prisma.user.findUnique({
    where: { slug },
    select: {
      id: true,
      _count: { select: { followers: true, following: true } },
      followers: { where: { followerId: me.id }, select: { followerId: true } },
      following: { where: { followingId: me.id }, select: { followingId: true } },
    },
  });
  if (!u) return null;
  return {
    followers: u._count.followers,
    following: u._count.following,
    isFollowing: u.followers.length > 0,
    followsYou: u.following.length > 0,
  };
}

/** Follow or unfollow; returns the new state. Following yourself is ignored. */
export async function toggleFollow(slug: string): Promise<{ following: boolean; followers: number }> {
  const me = await requireUser();
  const target = await prisma.user.findUnique({ where: { slug }, select: { id: true } });
  if (!target || target.id === me.id) return { following: false, followers: 0 };

  const removed = await prisma.follow.deleteMany({ where: { followerId: me.id, followingId: target.id } });
  let following = false;
  if (removed.count === 0) {
    following = true;
    await prisma.follow.upsert({
      where: { followerId_followingId: { followerId: me.id, followingId: target.id } },
      create: { followerId: me.id, followingId: target.id },
      update: {},
    });
    // One notification per follower, not one per re-follow.
    const already = await prisma.notification.findFirst({
      where: { userId: target.id, actorId: me.id, kind: "follow" },
      select: { id: true },
    });
    if (!already) {
      await prisma.notification.create({
        data: { userId: target.id, actorId: me.id, kind: "follow", title: `${me.name} started following you`, href: `/people/${me.slug}` },
      });
    }
  }
  const followers = await prisma.follow.count({ where: { followingId: target.id } });
  return { following, followers };
}

/** People worth following: share a mastermind with you, or are active, and you don't follow yet. */
export async function getSuggestions(limit = 3): Promise<(AuthorDTO & { role: string })[]> {
  const me = await requireUser();
  const notFollowed = { id: { not: me.id }, isStaff: false, followers: { none: { followerId: me.id } } };

  const sharedGroup = await prisma.user.findMany({
    where: {
      ...notFollowed,
      memberships: { some: { status: "active", group: { memberships: { some: { userId: me.id, status: "active" } } } } },
    },
    take: limit,
    select: { slug: true, name: true, headline: true, image: true, color: true, role: true },
  });
  const rest =
    sharedGroup.length < limit
      ? await prisma.user.findMany({
          where: { ...notFollowed, slug: { notIn: sharedGroup.map((u) => u.slug) } },
          orderBy: [{ followers: { _count: "desc" } }, { createdAt: "asc" }],
          take: limit - sharedGroup.length,
          select: { slug: true, name: true, headline: true, image: true, color: true, role: true },
        })
      : [];
  return [...sharedGroup, ...rest].map((u) => ({ ...toAuthor(u), role: u.role }));
}
