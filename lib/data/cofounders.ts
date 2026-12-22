import "server-only";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { Forbidden, requireUser } from "./auth";
import { toAuthor, type AuthorDTO } from "./dto";

// Co-founder matching.
//
// A listing is opt-in and separate from the profile. To ask someone for an
// intro you need a live listing of your own, so both sides can see who is
// asking. Email addresses are revealed to both people only when the intro is
// accepted, and to nobody else.

export const SKILL_AREAS = ["technical", "business", "design", "domain"] as const;
export const STAGES = ["idea", "building", "launched", "revenue"] as const;
export const COMMITMENTS = ["full_time", "part_time", "flexible"] as const;
export const EQUITY = ["equal", "negotiable", "open"] as const;

export const AREA_LABEL: Record<string, string> = { technical: "Technical", business: "Business", design: "Design", domain: "Industry expertise" };
export const STAGE_LABEL: Record<string, string> = { idea: "Idea", building: "Building", launched: "Launched", revenue: "Revenue" };
export const COMMITMENT_LABEL: Record<string, string> = { full_time: "Full-time", part_time: "Part-time", flexible: "Flexible" };
export const EQUITY_LABEL: Record<string, string> = { equal: "Equal split", negotiable: "Negotiable", open: "Open to discuss" };

const LISTING_ROLES = ["Founder", "Operator"];
const INTROS_PER_WEEK = 10;

export type ListingDTO = {
  headline: string;
  about: string;
  bring: string;
  seeking: string;
  skills: string[];
  industries: string[];
  stage: string;
  commitment: string;
  equity: string;
  location: string | null;
  remoteOk: boolean;
  isActive: boolean;
  updatedAt: Date;
};

export type IntroState =
  | { kind: "none" }
  | { kind: "sent"; status: "pending" | "accepted" | "declined" }
  | { kind: "received"; id: string; status: "pending" | "accepted" | "declined" };

export type CandidateDTO = { person: AuthorDTO & { location: string | null }; listing: ListingDTO; intro: IntroState };

const split = (s: string) => s.split(",").map((x) => x.trim()).filter(Boolean);

type ListingRow = {
  headline: string;
  about: string;
  bring: string;
  seeking: string;
  skills: string;
  industries: string;
  stage: string;
  commitment: string;
  equity: string;
  location: string | null;
  remoteOk: boolean;
  isActive: boolean;
  updatedAt: Date;
};

const toListing = (l: ListingRow): ListingDTO => ({ ...l, skills: split(l.skills), industries: split(l.industries) });

export async function getMyListing(): Promise<{ listing: ListingDTO | null; canList: boolean }> {
  const me = await requireUser();
  const l = await prisma.cofounderProfile.findUnique({ where: { userId: me.id } });
  return { listing: l ? toListing(l) : null, canList: LISTING_ROLES.includes(me.role) };
}

export async function browseCofounders(filters: { seeking?: string; bring?: string; commitment?: string; stage?: string; q?: string }) {
  const me = await requireUser();
  const q = filters.q?.trim().slice(0, 80);
  const contains = q ? { contains: q, mode: "insensitive" as const } : undefined;
  const one = <T extends readonly string[]>(list: T, v?: string) => (v && (list as readonly string[]).includes(v) ? v : undefined);

  const rows = await prisma.cofounderProfile.findMany({
    where: {
      isActive: true,
      userId: { not: me.id },
      // "Looking for technical" means people who bring technical skills.
      ...(one(SKILL_AREAS, filters.seeking) ? { bring: filters.seeking } : {}),
      ...(one(SKILL_AREAS, filters.bring) ? { seeking: filters.bring } : {}),
      ...(one(COMMITMENTS, filters.commitment) ? { commitment: filters.commitment } : {}),
      ...(one(STAGES, filters.stage) ? { stage: filters.stage } : {}),
      ...(contains ? { OR: [{ headline: contains }, { about: contains }, { skills: contains }, { industries: contains }, { user: { name: contains } }] } : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: 60,
    include: {
      user: {
        select: {
          id: true,
          slug: true,
          name: true,
          headline: true,
          image: true,
          color: true,
          location: true,
          introsSent: { where: { toId: me.id }, select: { id: true, status: true } },
          introsReceived: { where: { fromId: me.id }, select: { status: true } },
        },
      },
    },
  });

  return rows.map((r): CandidateDTO => {
    const sent = r.user.introsReceived[0];
    const received = r.user.introsSent[0];
    const intro: IntroState = sent
      ? { kind: "sent", status: sent.status === "accepted" ? "accepted" : "pending" }
      : received
        ? { kind: "received", id: received.id, status: received.status as "pending" | "accepted" | "declined" }
        : { kind: "none" };
    return { person: { ...toAuthor(r.user), location: r.location ?? r.user.location }, listing: toListing(r), intro };
  });
}

const csv = (max: number) =>
  z
    .string()
    .max(400)
    .transform((s) => [...new Set(split(s).map((x) => x.slice(0, 40)))].slice(0, max).join(", "));

const ListingInput = z.object({
  headline: z.string().trim().min(10, "Write a one-line summary (at least 10 characters).").max(140),
  about: z.string().trim().min(40, "Tell people a bit more (at least 40 characters).").max(2000),
  bring: z.enum(SKILL_AREAS),
  seeking: z.enum(SKILL_AREAS),
  skills: csv(12),
  industries: csv(6),
  stage: z.enum(STAGES),
  commitment: z.enum(COMMITMENTS),
  equity: z.enum(EQUITY),
  location: z
    .string()
    .trim()
    .max(80)
    .transform((v) => v || null),
  remoteOk: z.boolean(),
});

export async function saveListing(raw: unknown) {
  const me = await requireUser();
  if (!LISTING_ROLES.includes(me.role)) throw new Forbidden("Co-founder listings are for founders and operators.");
  const data = ListingInput.parse(raw);
  await prisma.cofounderProfile.upsert({
    where: { userId: me.id },
    create: { ...data, userId: me.id, isActive: true },
    update: { ...data },
  });
}

export async function setListingActive(isActive: boolean) {
  const me = await requireUser();
  await prisma.cofounderProfile.updateMany({ where: { userId: me.id }, data: { isActive } });
}

const IntroInput = z.object({
  slug: z.string().min(1).max(60),
  message: z.string().trim().min(30, "Say a little about why you'd be a good fit (at least 30 characters).").max(1000),
});

export async function requestIntro(raw: unknown) {
  const me = await requireUser();
  const { slug, message } = IntroInput.parse(raw);

  const mine = await prisma.cofounderProfile.findUnique({ where: { userId: me.id }, select: { isActive: true } });
  if (!mine?.isActive) throw new Forbidden("Publish your own listing first, so they can see who's asking.");

  const target = await prisma.user.findUnique({
    where: { slug },
    select: { id: true, cofounder: { select: { isActive: true } } },
  });
  if (!target || target.id === me.id || !target.cofounder?.isActive) throw new Forbidden("That listing isn't available.");

  const existing = await prisma.introRequest.findFirst({
    where: { OR: [{ fromId: me.id, toId: target.id }, { fromId: target.id, toId: me.id }] },
    select: { id: true },
  });
  if (existing) throw new Forbidden("You've already been in touch about an intro.");

  const recent = await prisma.introRequest.count({
    where: { fromId: me.id, createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) } },
  });
  if (recent >= INTROS_PER_WEEK) throw new Forbidden(`You can send up to ${INTROS_PER_WEEK} intro requests a week.`);

  await prisma.introRequest.create({ data: { fromId: me.id, toId: target.id, message } });
  await prisma.notification.create({
    data: { userId: target.id, actorId: me.id, kind: "intro", title: `${me.name} would like a co-founder intro`, href: "/cofounders?tab=intros" },
  });
}

export async function respondToIntro(introId: string, accept: boolean) {
  const me = await requireUser();
  const intro = await prisma.introRequest.findUnique({ where: { id: introId }, select: { id: true, toId: true, fromId: true, status: true } });
  if (!intro || intro.toId !== me.id) throw new Forbidden("That intro request isn't yours.");
  if (intro.status !== "pending") return;
  await prisma.introRequest.update({
    where: { id: intro.id },
    data: { status: accept ? "accepted" : "declined", respondedAt: new Date() },
  });
  // Declines are quiet: the sender sees "no response" rather than a rejection notice.
  if (accept) {
    await prisma.notification.create({
      data: { userId: intro.fromId, actorId: me.id, kind: "intro", title: `${me.name} accepted your co-founder intro`, href: "/cofounders?tab=intros" },
    });
  }
}

export type IntroDTO = {
  id: string;
  direction: "received" | "sent";
  status: "pending" | "accepted" | "declined";
  message: string;
  createdAt: Date;
  person: AuthorDTO;
  /** Only once accepted. */
  email: string | null;
};

export async function getMyIntros(): Promise<IntroDTO[]> {
  const me = await requireUser();
  const personSelect = { slug: true, name: true, headline: true, image: true, color: true, email: true } as const;
  const rows = await prisma.introRequest.findMany({
    where: { OR: [{ toId: me.id }, { fromId: me.id }] },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { from: { select: personSelect }, to: { select: personSelect } },
  });
  return rows.map((r) => {
    const received = r.toId === me.id;
    const other = received ? r.from : r.to;
    const status = r.status as IntroDTO["status"];
    return {
      id: r.id,
      direction: received ? "received" : "sent",
      // A sender never learns about a decline; it stays "pending" for them.
      status: !received && status === "declined" ? "pending" : status,
      message: r.message,
      createdAt: r.createdAt,
      person: toAuthor(other),
      email: status === "accepted" ? other.email : null,
    };
  });
}
