import "server-only";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireUser } from "./auth";
import { safeTimeZone, startOfLocalWeek } from "@/lib/time";
import { toAuthor, type AuthorDTO } from "./dto";

export type ProfileDTO = AuthorDTO & {
  role: string;
  bio: string | null;
  company: string | null;
  location: string | null;
  website: string | null;
  coverImage: string | null;
  joinedAt: Date;
  isMe: boolean;
  focus: { weekSeconds: number; allTimeSeconds: number; sessions: number };
  counts: { posts: number; questions: number; answers: number };
  masterminds: { slug: string; title: string; industry: string }[];
  mentor: { headline: string; yearsExperience: number; ratingAvg: number; reviewCount: number; expertise: string[] } | null;
};

export async function getProfile(slug: string): Promise<ProfileDTO | null> {
  const me = await requireUser();
  const u = await prisma.user.findUnique({
    where: { slug },
    select: {
      id: true,
      slug: true,
      name: true,
      headline: true,
      image: true,
      color: true,
      role: true,
      bio: true,
      company: true,
      location: true,
      website: true,
      coverImage: true,
      timezone: true,
      createdAt: true,
      advisorProfile: {
        select: {
          headline: true,
          yearsExperience: true,
          ratingAvg: true,
          reviewCount: true,
          expertise: { select: { tag: { select: { name: true } } } },
        },
      },
      memberships: {
        where: { status: "active", group: { status: "active", visibility: "listed" } },
        select: { group: { select: { slug: true, title: true, industry: true } } },
        take: 6,
      },
      _count: { select: { feedPosts: true, questions: true, answers: true } },
    },
  });
  if (!u) return null;

  const [week, all] = await Promise.all([
    prisma.workSession.aggregate({ where: { userId: u.id, startedAt: { gte: startOfLocalWeek(new Date(), safeTimeZone(u.timezone)) } }, _sum: { focusSeconds: true } }),
    prisma.workSession.aggregate({ where: { userId: u.id }, _sum: { focusSeconds: true }, _count: true }),
  ]);

  return {
    ...toAuthor(u),
    role: u.role,
    bio: u.bio,
    company: u.company,
    location: u.location,
    website: u.website,
    coverImage: u.coverImage,
    joinedAt: u.createdAt,
    isMe: u.id === me.id,
    focus: { weekSeconds: week._sum.focusSeconds ?? 0, allTimeSeconds: all._sum.focusSeconds ?? 0, sessions: all._count },
    counts: { posts: u._count.feedPosts, questions: u._count.questions, answers: u._count.answers },
    masterminds: u.memberships.map((m) => m.group),
    mentor: u.advisorProfile
      ? {
          headline: u.advisorProfile.headline,
          yearsExperience: u.advisorProfile.yearsExperience,
          ratingAvg: u.advisorProfile.ratingAvg,
          reviewCount: u.advisorProfile.reviewCount,
          expertise: u.advisorProfile.expertise.map((e) => e.tag.name),
        }
      : null,
  };
}

export type SearchResultsDTO = {
  people: (AuthorDTO & { role: string })[];
  posts: { id: string; body: string; createdAt: Date; author: AuthorDTO }[];
  questions: { id: string; title: string; answerCount: number; createdAt: Date }[];
};

export async function search(q: string): Promise<SearchResultsDTO> {
  await requireUser();
  const term = q.trim().slice(0, 100);
  if (term.length < 2) return { people: [], posts: [], questions: [] };
  const contains = { contains: term, mode: "insensitive" as const };

  const [people, posts, questions] = await Promise.all([
    prisma.user.findMany({
      where: { OR: [{ name: contains }, { headline: contains }, { company: contains }] },
      take: 8,
      select: { slug: true, name: true, headline: true, image: true, color: true, role: true },
    }),
    prisma.feedPost.findMany({
      where: { body: contains },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, body: true, createdAt: true, author: { select: { slug: true, name: true, headline: true, image: true, color: true } } },
    }),
    prisma.question.findMany({
      where: { OR: [{ title: contains }, { body: contains }] },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, title: true, createdAt: true, _count: { select: { answers: true } } },
    }),
  ]);

  return {
    people: people.map((u) => ({ ...toAuthor(u), role: u.role })),
    posts: posts.map((p) => ({ id: p.id, body: p.body, createdAt: p.createdAt, author: toAuthor(p.author) })),
    questions: questions.map((x) => ({ id: x.id, title: x.title, answerCount: x._count.answers, createdAt: x.createdAt })),
  };
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export type MySettingsDTO = {
  name: string;
  image: string | null;
  coverImage: string | null;
  color: string;
  headline: string;
  company: string;
  location: string;
  website: string;
  bio: string;
  timezone: string;
  email: string | null;
  marketingOptIn: boolean;
  marketingOptInAt: Date | null;
};

export async function getMySettings(): Promise<MySettingsDTO> {
  const me = await requireUser();
  const u = await prisma.user.findUniqueOrThrow({ where: { id: me.id } });
  return {
    name: u.name,
    image: u.image,
    coverImage: u.coverImage,
    color: u.color,
    headline: u.headline ?? "",
    company: u.company ?? "",
    location: u.location ?? "",
    website: u.website ?? "",
    bio: u.bio ?? "",
    timezone: u.timezone,
    email: u.email,
    marketingOptIn: u.marketingOptIn,
    marketingOptInAt: u.marketingOptInAt,
  };
}

const optional = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? null : v));

const ProfileInput = z.object({
  name: z.string().trim().min(2, "Enter your name.").max(80),
  headline: optional(120),
  company: optional(80),
  location: optional(80),
  website: optional(200).refine((v) => v === null || /^https?:\/\/\S+\.\S+/.test(v), "Website must start with https://"),
  bio: optional(1200),
  timezone: z.string().refine((tz) => {
    try {
      new Intl.DateTimeFormat("en", { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, "Choose a valid time zone."),
});

export async function updateMyProfile(raw: unknown) {
  const me = await requireUser();
  const data = ProfileInput.parse(raw);
  await prisma.user.update({ where: { id: me.id }, data });
  return { slug: me.slug };
}

/** Marketing consent. Recording when and where is what CASL asks of us. */
export async function setMarketingOptIn(optIn: boolean) {
  const me = await requireUser();
  await prisma.user.update({
    where: { id: me.id },
    data: optIn
      ? { marketingOptIn: true, marketingOptInAt: new Date(), marketingOptInSource: "settings" }
      : { marketingOptIn: false, marketingOptInAt: null, marketingOptInSource: null },
  });
}
