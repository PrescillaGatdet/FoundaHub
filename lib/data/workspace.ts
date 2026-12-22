import "server-only";

import { z } from "zod";
import { dayKey, safeTimeZone, startOfLocalDay, startOfLocalWeek, weekdayLabel } from "@/lib/time";
import { prisma } from "@/lib/prisma";
import { getCurrentUser, requireUser, Forbidden, UpgradeRequired } from "./auth";
import { TIERS, parseMinTier, tierAtLeast, type TierId } from "@/lib/membership/tiers";
import {
  GOAL_MAX_LENGTH,
  MAX_SESSION_MS,
  MAX_SIGNALS_PER_SYNC,
  MAX_SIGNAL_BYTES,
  STALE_AFTER_MS,
  STREAK_MIN_SECONDS,
} from "@/lib/workspace/rules";

// ---------------------------------------------------------------------------
// Workspace — live co-working rooms.
//
// Invariants:
//   1. Focus time is server-verified: lastSeenAt − startedAt, advanced only by
//      heartbeats from the session's owner. The client never reports a duration.
//   2. One open session per member. Starting a new one closes the old, so two
//      tabs can't double-count.
//   3. A session that misses heartbeats ends at its LAST heartbeat; one that
//      reaches MAX_SESSION_MS ends at the cap.
//   4. Signalling only flows between live sessions in the same room, and every
//      sync re-checks the member's tier — a lapsed plan drops out of the room.
// ---------------------------------------------------------------------------

export type WorkerDTO = {
  slug: string;
  name: string;
  headline: string | null;
  image: string | null;
  color: string;
};

export type RoomParticipantDTO = WorkerDTO & {
  goal: string | null;
  startedAt: Date;
};

export type RoomDTO = {
  slug: string;
  name: string;
  description: string;
  kind: string;
  capacity: number;
  minTier: TierId;
  minTierName: string;
  participants: RoomParticipantDTO[];
  isFull: boolean;
  viewerCanJoin: boolean;
};

export type DayTotalDTO = { date: string; label: string; seconds: number };

export type WorkStatsDTO = {
  todaySeconds: number;
  weekSeconds: number;
  allTimeSeconds: number;
  sessionCount: number;
  streakDays: number;
  last7Days: DayTotalDTO[];
};

export type LeaderboardEntryDTO = WorkerDTO & { seconds: number; isViewer: boolean };

export type LobbyDTO = {
  rooms: RoomDTO[];
  liveCount: number;
  communityWeekSeconds: number;
  leaderboard: LeaderboardEntryDTO[];
  viewer: {
    stats: WorkStatsDTO;
    activeRoomSlug: string | null;
  } | null;
};

/** Sent to the room client on join; never contains another member's ids. */
export type StartedSessionDTO = {
  sessionId: string;
  startedAt: Date;
  todaySeconds: number;
};

export type PeerDTO = {
  sessionId: string;
  user: WorkerDTO;
  goal: string | null;
  startedAt: Date;
  cameraOn: boolean;
  micOn: boolean;
  todaySeconds: number;
};

export type SyncResultDTO = {
  serverNow: number;
  focusSeconds: number;
  todaySeconds: number;
  peers: PeerDTO[];
  signals: { id: number; from: string; kind: SignalKind; payload: unknown }[];
};

/** The session is over; `reason` tells the client whether to rejoin silently. */
export class SessionEnded extends Error {
  constructor(public readonly reason: "ended" | "stale" | "max_duration") {
    super(`Session ${reason}.`);
    this.name = "SessionEnded";
  }
}

const workerSelect = { slug: true, name: true, headline: true, image: true, color: true } as const;

// ---------------------------------------------------------------------------
// Time: every "today", "this week" and streak is counted in the member's own
// time zone (lib/time.ts). A session counts toward the day it started.
// ---------------------------------------------------------------------------

const liveCutoff = (now = new Date()) => new Date(now.getTime() - STALE_AFTER_MS);

function focusSecondsBetween(startedAt: Date, until: Date): number {
  const ms = Math.min(until.getTime() - startedAt.getTime(), MAX_SESSION_MS);
  return Math.max(0, Math.floor(ms / 1000));
}

/**
 * Closes sessions that stopped heartbeating, at their last heartbeat. Called
 * lazily from reads so the lobby never shows a ghost — no cron needed.
 */
async function endStaleSessions(where: { userId?: string; roomId?: string } = {}) {
  const stale = await prisma.workSession.findMany({
    where: { ...where, endedAt: null, lastSeenAt: { lt: liveCutoff() } },
    select: { id: true, startedAt: true, lastSeenAt: true },
  });
  for (const s of stale) {
    await endSessionAt(s.id, s.startedAt, s.lastSeenAt);
  }
}

async function endSessionAt(id: string, startedAt: Date, at: Date) {
  const capped = new Date(Math.min(at.getTime(), startedAt.getTime() + MAX_SESSION_MS));
  await prisma.$transaction([
    prisma.workSession.update({
      where: { id },
      data: { endedAt: capped, lastSeenAt: capped, focusSeconds: focusSecondsBetween(startedAt, capped) },
    }),
    prisma.workSignal.deleteMany({ where: { OR: [{ fromId: id }, { toId: id }] } }),
  ]);
}

/** Each member's focus today, by their own calendar day. */
async function todaySecondsFor(userIds: string[]): Promise<Map<string, number>> {
  if (userIds.length === 0) return new Map();
  const now = new Date();
  const [users, sessions] = await Promise.all([
    prisma.user.findMany({ where: { id: { in: userIds } }, select: { id: true, timezone: true } }),
    // Wide enough to cover "today" in every zone from Newfoundland to Hawaii.
    prisma.workSession.findMany({
      where: { userId: { in: userIds }, startedAt: { gte: new Date(now.getTime() - 50 * 3_600_000) } },
      select: { userId: true, startedAt: true, focusSeconds: true },
    }),
  ]);
  const since = new Map(users.map((u) => [u.id, startOfLocalDay(now, safeTimeZone(u.timezone))]));
  const totals = new Map<string, number>(userIds.map((id) => [id, 0]));
  for (const s of sessions) {
    const start = since.get(s.userId);
    if (start && s.startedAt >= start) totals.set(s.userId, (totals.get(s.userId) ?? 0) + s.focusSeconds);
  }
  return totals;
}

// ---------------------------------------------------------------------------
// Reads
// ---------------------------------------------------------------------------

type RoomRow = {
  id: string;
  slug: string;
  name: string;
  description: string;
  kind: string;
  capacity: number;
  minTier: string;
  sessions: { goal: string | null; startedAt: Date; user: WorkerDTO }[];
};

function toRoom(r: RoomRow, viewerTier: TierId | null): RoomDTO {
  const minTier = parseMinTier(r.minTier);
  return {
    slug: r.slug,
    name: r.name,
    description: r.description,
    kind: r.kind,
    capacity: r.capacity,
    minTier,
    minTierName: TIERS[minTier].name,
    participants: r.sessions.map((s) => ({ ...s.user, goal: s.goal, startedAt: s.startedAt })),
    isFull: r.sessions.length >= r.capacity,
    viewerCanJoin: viewerTier !== null && tierAtLeast(viewerTier, minTier),
  };
}

const roomSelect = () =>
  ({
    id: true,
    slug: true,
    name: true,
    description: true,
    kind: true,
    capacity: true,
    minTier: true,
    sessions: {
      where: { endedAt: null, lastSeenAt: { gte: liveCutoff() } },
      orderBy: { startedAt: "asc" },
      select: { goal: true, startedAt: true, user: { select: workerSelect } },
    },
  }) as const;

export async function getWorkspaceLobby(): Promise<LobbyDTO> {
  await endStaleSessions();
  const viewer = await getCurrentUser();
  // The shared leaderboard resets on Monday in the viewer's zone.
  const weekStart = startOfLocalWeek(new Date(), safeTimeZone(viewer?.timezone));

  const [rooms, community, board, active] = await Promise.all([
    prisma.workRoom.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: roomSelect(),
    }),
    prisma.workSession.aggregate({
      where: { startedAt: { gte: weekStart } },
      _sum: { focusSeconds: true },
    }),
    prisma.workSession.groupBy({
      by: ["userId"],
      where: { startedAt: { gte: weekStart } },
      _sum: { focusSeconds: true },
      orderBy: { _sum: { focusSeconds: "desc" } },
      take: 8,
    }),
    viewer
      ? prisma.workSession.findFirst({
          where: { userId: viewer.id, endedAt: null, lastSeenAt: { gte: liveCutoff() } },
          select: { room: { select: { slug: true } } },
        })
      : null,
  ]);

  const boardUsers = await prisma.user.findMany({
    where: { id: { in: board.map((b) => b.userId) } },
    select: { id: true, ...workerSelect },
  });
  const byId = new Map(boardUsers.map((u) => [u.id, u]));

  const leaderboard: LeaderboardEntryDTO[] = board
    .filter((b) => (b._sum.focusSeconds ?? 0) > 0 && byId.has(b.userId))
    .map((b) => {
      const { id, ...user } = byId.get(b.userId)!;
      return { ...user, seconds: b._sum.focusSeconds ?? 0, isViewer: id === viewer?.id };
    });

  const roomDTOs = rooms.map((r) => toRoom(r, viewer?.tier ?? null));

  return {
    rooms: roomDTOs,
    liveCount: roomDTOs.reduce((n, r) => n + r.participants.length, 0),
    communityWeekSeconds: community._sum.focusSeconds ?? 0,
    leaderboard,
    viewer: viewer
      ? { stats: await statsFor(viewer.id, viewer.timezone), activeRoomSlug: active?.room.slug ?? null }
      : null,
  };
}

export async function getMyWorkStats(): Promise<WorkStatsDTO> {
  const user = await requireUser();
  return statsFor(user.id, user.timezone);
}

async function statsFor(userId: string, timeZone: string): Promise<WorkStatsDTO> {
  const tz = safeTimeZone(timeZone);
  const now = new Date();
  const horizon = startOfLocalDay(now, tz, 120);

  const [all, recent] = await Promise.all([
    prisma.workSession.aggregate({
      where: { userId },
      _sum: { focusSeconds: true },
      _count: true,
    }),
    prisma.workSession.findMany({
      where: { userId, startedAt: { gte: horizon } },
      select: { startedAt: true, focusSeconds: true },
    }),
  ]);

  const perDay = new Map<string, number>();
  for (const s of recent) {
    const k = dayKey(s.startedAt, tz);
    perDay.set(k, (perDay.get(k) ?? 0) + s.focusSeconds);
  }
  // Local day key `n` days ago (noon avoids DST edges).
  const keyDaysAgo = (n: number) => dayKey(new Date(startOfLocalDay(now, tz, n).getTime() + 12 * 3_600_000), tz);

  const last7Days: DayTotalDTO[] = [];
  for (let i = 6; i >= 0; i--) {
    const key = keyDaysAgo(i);
    last7Days.push({ date: key, label: i === 0 ? "Today" : weekdayLabel(key), seconds: perDay.get(key) ?? 0 });
  }

  // Today not done yet doesn't break a streak — it just doesn't extend it.
  let streakDays = 0;
  let back = (perDay.get(keyDaysAgo(0)) ?? 0) < STREAK_MIN_SECONDS ? 1 : 0;
  while (back < 400 && (perDay.get(keyDaysAgo(back)) ?? 0) >= STREAK_MIN_SECONDS) {
    streakDays++;
    back++;
  }

  const weekStart = startOfLocalWeek(now, tz);
  return {
    todaySeconds: perDay.get(keyDaysAgo(0)) ?? 0,
    weekSeconds: recent
      .filter((s) => s.startedAt >= weekStart)
      .reduce((n, s) => n + s.focusSeconds, 0),
    allTimeSeconds: all._sum.focusSeconds ?? 0,
    sessionCount: all._count,
    streakDays,
    last7Days,
  };
}

export async function getRoom(slug: string): Promise<RoomDTO | null> {
  const viewer = await getCurrentUser();
  const room = await prisma.workRoom.findFirst({
    where: { slug, isActive: true },
    select: roomSelect(),
  });
  if (!room) return null;
  await endStaleSessions({ roomId: room.id });
  return toRoom(room, viewer?.tier ?? null);
}

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

const startSchema = z.object({
  roomSlug: z.string().min(1).max(80),
  goal: z
    .string()
    .trim()
    .max(GOAL_MAX_LENGTH, `Keep your goal under ${GOAL_MAX_LENGTH} characters.`)
    .transform((v) => v || null),
  cameraOn: z.boolean(),
  micOn: z.boolean(),
});

export async function startSession(raw: unknown): Promise<StartedSessionDTO> {
  const user = await requireUser();
  const parsed = startSchema.safeParse(raw);
  if (!parsed.success) throw new Error(parsed.error.issues[0]?.message ?? "Check your details.");
  const input = parsed.data;

  const room = await prisma.workRoom.findFirst({
    where: { slug: input.roomSlug, isActive: true },
    select: { id: true, capacity: true, minTier: true, name: true },
  });
  if (!room) throw new Error("That room is closed.");

  const minTier = parseMinTier(room.minTier);
  if (!tierAtLeast(user.tier, minTier)) {
    throw new UpgradeRequired(minTier, `${room.name} is for ${TIERS[minTier].name} members.`);
  }

  // Invariant 2: close any other open session of ours first (another tab, or a
  // room we never left). Its time is kept up to its last heartbeat.
  const open = await prisma.workSession.findMany({
    where: { userId: user.id, endedAt: null },
    select: { id: true, startedAt: true, lastSeenAt: true },
  });
  for (const s of open) await endSessionAt(s.id, s.startedAt, s.lastSeenAt);

  await endStaleSessions({ roomId: room.id });

  // Count and insert under a per-room lock, so two people joining at the same
  // moment cannot both take the last seat.
  const session = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${"work-room:" + room.id}))`;
    const here = await tx.workSession.count({
      where: { roomId: room.id, endedAt: null, lastSeenAt: { gte: liveCutoff() } },
    });
    if (here >= room.capacity) {
      throw new Forbidden(`${room.name} is full right now. Try another room.`);
    }
    return tx.workSession.create({
      data: {
        roomId: room.id,
        userId: user.id,
        goal: input.goal,
        cameraOn: input.cameraOn,
        micOn: input.micOn,
      },
      select: { id: true, startedAt: true },
    });
  });

  const today = await todaySecondsFor([user.id]);
  return { sessionId: session.id, startedAt: session.startedAt, todaySeconds: today.get(user.id) ?? 0 };
}

const SIGNAL_KINDS = ["offer", "answer", "candidate"] as const;
export type SignalKind = (typeof SIGNAL_KINDS)[number];

const syncSchema = z.object({
  /** Ids of signals the client has handled; they are deleted. */
  ack: z.array(z.number().int().positive()).max(MAX_SIGNALS_PER_SYNC * 4).default([]),
  cameraOn: z.boolean(),
  micOn: z.boolean(),
  goal: z.string().trim().max(GOAL_MAX_LENGTH).nullable().optional(),
  signals: z
    .array(
      z.object({
        to: z.string().min(1).max(40),
        kind: z.enum(SIGNAL_KINDS),
        payload: z.unknown(),
      }),
    )
    .max(MAX_SIGNALS_PER_SYNC)
    .default([]),
});

/**
 * One request does three jobs: heartbeat (extends verified focus time),
 * presence (who else is here) and signalling (WebRTC offers/answers/ICE).
 */
export async function syncSession(sessionId: string, raw: unknown): Promise<SyncResultDTO> {
  const user = await requireUser();
  const parsed = syncSchema.safeParse(raw);
  if (!parsed.success) throw new Error("Malformed sync request.");
  const input = parsed.data;

  const session = await prisma.workSession.findUnique({
    where: { id: sessionId },
    select: {
      id: true,
      userId: true,
      roomId: true,
      startedAt: true,
      lastSeenAt: true,
      endedAt: true,
      room: { select: { minTier: true, isActive: true } },
    },
  });
  if (!session || session.userId !== user.id) throw new Forbidden("That session is not yours.");
  if (session.endedAt) throw new SessionEnded("ended");

  const now = new Date();
  if (now.getTime() - session.lastSeenAt.getTime() > STALE_AFTER_MS) {
    await endSessionAt(session.id, session.startedAt, session.lastSeenAt);
    throw new SessionEnded("stale");
  }
  if (now.getTime() - session.startedAt.getTime() >= MAX_SESSION_MS) {
    await endSessionAt(session.id, session.startedAt, now);
    throw new SessionEnded("max_duration");
  }
  // Invariant 4: the plan is re-checked on every heartbeat, not just at the door.
  const minTier = parseMinTier(session.room.minTier);
  if (!session.room.isActive || !tierAtLeast(user.tier, minTier)) {
    await endSessionAt(session.id, session.startedAt, now);
    throw new UpgradeRequired(minTier, `This room is for ${TIERS[minTier].name} members.`);
  }

  const focusSeconds = focusSecondsBetween(session.startedAt, now);
  await prisma.workSession.update({
    where: { id: session.id },
    data: {
      lastSeenAt: now,
      focusSeconds,
      cameraOn: input.cameraOn,
      micOn: input.micOn,
      ...(input.goal !== undefined ? { goal: input.goal || null } : {}),
    },
  });

  const peers = await prisma.workSession.findMany({
    where: {
      roomId: session.roomId,
      endedAt: null,
      lastSeenAt: { gte: liveCutoff(now) },
      id: { not: session.id },
    },
    orderBy: { startedAt: "asc" },
    select: {
      id: true,
      userId: true,
      goal: true,
      startedAt: true,
      cameraOn: true,
      micOn: true,
      user: { select: workerSelect },
    },
  });
  const peerIds = new Set(peers.map((p) => p.id));

  // Only to live peers in this room, and only small JSON — silently drop the rest.
  const outgoing = input.signals
    .filter((s) => peerIds.has(s.to))
    .map((s) => ({ ...s, json: JSON.stringify(s.payload ?? null) }))
    .filter((s) => s.json.length <= MAX_SIGNAL_BYTES);

  const [, , incoming, today] = await Promise.all([
    outgoing.length
      ? prisma.workSignal.createMany({
          data: outgoing.map((s) => ({ fromId: session.id, toId: s.to, kind: s.kind, payload: s.json })),
        })
      : null,
    input.ack.length
      ? prisma.workSignal.deleteMany({ where: { toId: session.id, id: { in: input.ack } } })
      : null,
    // Everything not yet acknowledged, oldest first. Ids are not a commit
    // order in Postgres, so delivery never relies on "greater than last seen".
    prisma.workSignal.findMany({
      where: { toId: session.id, ...(input.ack.length ? { id: { notIn: input.ack } } : {}) },
      orderBy: { id: "asc" },
      take: 200,
      select: { id: true, fromId: true, kind: true, payload: true },
    }),
    todaySecondsFor([user.id, ...peers.map((p) => p.userId)]),
  ]);

  return {
    serverNow: now.getTime(),
    focusSeconds,
    todaySeconds: today.get(user.id) ?? 0,
    peers: peers.map((p) => ({
      sessionId: p.id,
      user: p.user,
      goal: p.goal,
      startedAt: p.startedAt,
      cameraOn: p.cameraOn,
      micOn: p.micOn,
      todaySeconds: today.get(p.userId) ?? 0,
    })),
    signals: incoming.map((s) => ({
      id: s.id,
      from: s.fromId,
      kind: s.kind as SignalKind,
      payload: safeParse(s.payload),
    })),
  };
}

/** Ends the caller's session now. Idempotent — leaving twice is fine. */
export async function leaveSession(sessionId: string): Promise<{ focusSeconds: number } | null> {
  const user = await requireUser();
  const session = await prisma.workSession.findUnique({
    where: { id: sessionId },
    select: { id: true, userId: true, startedAt: true, lastSeenAt: true, endedAt: true, focusSeconds: true },
  });
  if (!session || session.userId !== user.id) throw new Forbidden("That session is not yours.");
  if (session.endedAt) return { focusSeconds: session.focusSeconds };

  // A leave after a long silence still ends at the last heartbeat (invariant 3).
  const now = new Date();
  const at = now.getTime() - session.lastSeenAt.getTime() > STALE_AFTER_MS ? session.lastSeenAt : now;
  await endSessionAt(session.id, session.startedAt, at);
  return { focusSeconds: focusSecondsBetween(session.startedAt, at) };
}

/**
 * STUN/TURN servers for the browser. Without TURN, roughly 1 in 10 members on
 * strict corporate or mobile NATs won't connect video — set
 * WORKSPACE_ICE_SERVERS (JSON RTCIceServer[]) before launch.
 */
export function getIceServers(): RTCIceServerConfig[] {
  const raw = process.env.WORKSPACE_ICE_SERVERS;
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      console.error("WORKSPACE_ICE_SERVERS is not valid JSON; falling back to public STUN.");
    }
  }
  return [{ urls: ["stun:stun.l.google.com:19302", "stun:stun1.l.google.com:19302"] }];
}

export type RTCIceServerConfig = { urls: string | string[]; username?: string; credential?: string };

function safeParse(json: string): unknown {
  try {
    return JSON.parse(json);
  } catch {
    return null;
  }
}
