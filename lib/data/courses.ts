import "server-only";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { parseVideoUrl } from "@/lib/feed/video";
import { formatMoney, parseCurrency, type Currency } from "@/lib/money";
import { TIERS, parseMinTier, tierAtLeast, type TierId } from "@/lib/membership/tiers";
import { Forbidden, requireStaff, requireUser, type SessionUser } from "./auth";
import { claimUpload } from "./uploads";

// ---------------------------------------------------------------------------
// Training: self-serve tool courses and programs.
//
// Access to a course, in order:
//   free      — minTier is "free": open to every signed-in member
//   included  — the member's plan is at least minTier
//   purchased — the member bought it once (an Enrollment with an orderRef)
//   buy       — not included, but sold separately (priceCents > 0)
//   upgrade   — not included and not sold separately
//
// Preview lessons are readable by any signed-in member. Every lesson read and
// every progress write checks access here, never only in a page.
//
// An Enrollment row is also how progress is stored. For free and included
// courses it is created on first progress with no orderRef, so it never counts
// as a purchase.
// ---------------------------------------------------------------------------

export const COURSE_KINDS = ["tool_training", "program"] as const;
export const COURSE_LEVELS = ["beginner", "intermediate", "advanced"] as const;
/** Tiers a course can require. Elite and Partner aren't sold, so they aren't offered. */
export const COURSE_TIERS = ["free", "access", "pro"] as const;

export type CourseKind = (typeof COURSE_KINDS)[number];
export type CourseLevel = (typeof COURSE_LEVELS)[number];


export type AccessState = "free" | "included" | "purchased" | "staff" | "buy" | "upgrade";

export type CourseAccess = {
  state: AccessState;
  hasAccess: boolean;
  minTier: TierId;
  /** "$49" when sold separately, else null. */
  priceLabel: string | null;
};

/** Content goes stale: AI tools change monthly. Older than this gets a note. */
const STALE_AFTER_DAYS = 182;

const kindOf = (s: string): CourseKind => (s === "program" ? "program" : "tool_training");
const levelOf = (s: string): CourseLevel => ((COURSE_LEVELS as readonly string[]).includes(s) ? (s as CourseLevel) : "beginner");

type AccessInput = { minTier: string; priceCents: number; currency: string };
type EnrollmentLike = { status: string; orderRef: string | null } | null | undefined;

function accessFor(user: SessionUser, course: AccessInput, enrollment: EnrollmentLike): CourseAccess {
  const minTier = parseMinTier(course.minTier);
  const priceLabel = course.priceCents > 0 ? formatMoney(course.priceCents, course.currency) : null;
  const base = { minTier, priceLabel };
  if (minTier === "free") return { ...base, state: "free", hasAccess: true };
  if (tierAtLeast(user.tier, minTier)) return { ...base, state: "included", hasAccess: true };
  if (enrollment && enrollment.orderRef && enrollment.status !== "refunded") return { ...base, state: "purchased", hasAccess: true };
  if (user.isStaff) return { ...base, state: "staff", hasAccess: true };
  return { ...base, state: course.priceCents > 0 ? "buy" : "upgrade", hasAccess: false };
}

function isStale(lastReviewedAt: Date, now = Date.now()) {
  return now - lastReviewedAt.getTime() > STALE_AFTER_DAYS * 86_400_000;
}

// ---------------------------------------------------------------------------
// Catalogue
// ---------------------------------------------------------------------------

export type CourseCardDTO = {
  slug: string;
  title: string;
  summary: string;
  kind: CourseKind;
  level: CourseLevel;
  coverImage: string | null;
  lessonCount: number;
  totalMinutes: number;
  instructor: { name: string; image: string | null; color: string };
  access: CourseAccess;
  lastReviewedAt: Date;
  stale: boolean;
  /** 0–100 when the viewer has started it, else null. */
  progress: number | null;
  completed: boolean;
};

const cardSelect = {
  id: true,
  slug: true,
  title: true,
  summary: true,
  kind: true,
  level: true,
  coverImage: true,
  minTier: true,
  priceCents: true,
  currency: true,
  lastReviewedAt: true,
  instructor: { select: { name: true, image: true, color: true } },
  lessons: { select: { id: true, durationMin: true } },
} as const;

type CardRow = {
  id: string;
  slug: string;
  title: string;
  summary: string;
  kind: string;
  level: string;
  coverImage: string | null;
  minTier: string;
  priceCents: number;
  currency: string;
  lastReviewedAt: Date;
  instructor: { name: string; image: string | null; color: string };
  lessons: { id: string; durationMin: number }[];
};

type MyEnrollment = { courseId: string; status: string; orderRef: string | null; progress: { lessonId: string }[] };

function toCard(user: SessionUser, c: CardRow, enrollment: MyEnrollment | undefined): CourseCardDTO {
  const lessonIds = new Set(c.lessons.map((l) => l.id));
  const done = enrollment ? enrollment.progress.filter((p) => lessonIds.has(p.lessonId)).length : 0;
  return {
    slug: c.slug,
    title: c.title,
    summary: c.summary,
    kind: kindOf(c.kind),
    level: levelOf(c.level),
    coverImage: c.coverImage,
    lessonCount: c.lessons.length,
    totalMinutes: c.lessons.reduce((n, l) => n + l.durationMin, 0),
    instructor: c.instructor,
    access: accessFor(user, c, enrollment),
    lastReviewedAt: c.lastReviewedAt,
    stale: isStale(c.lastReviewedAt),
    progress: enrollment && done > 0 && c.lessons.length > 0 ? Math.round((done / c.lessons.length) * 100) : null,
    completed: enrollment?.status === "completed",
  };
}

async function myEnrollments(userId: string, courseIds?: string[]) {
  const rows = await prisma.enrollment.findMany({
    where: { userId, ...(courseIds && { courseId: { in: courseIds } }) },
    select: { courseId: true, status: true, orderRef: true, progress: { select: { lessonId: true } } },
  });
  return new Map(rows.map((r) => [r.courseId, r]));
}

const filterSchema = z.object({
  kind: z.enum(COURSE_KINDS).optional().catch(undefined),
  level: z.enum(COURSE_LEVELS).optional().catch(undefined),
});

export async function listCourses(raw: { kind?: string; level?: string } = {}) {
  const user = await requireUser();
  const filter = filterSchema.parse(raw);
  const rows = await prisma.course.findMany({
    where: { isPublished: true, ...(filter.kind && { kind: filter.kind }), ...(filter.level && { level: filter.level }) },
    orderBy: [{ createdAt: "asc" }],
    select: cardSelect,
  });
  const enrollments = await myEnrollments(user.id, rows.map((r) => r.id));
  return rows.map((c) => toCard(user, c, enrollments.get(c.id)));
}

/** Courses the viewer has started, can still open, and hasn't finished. Most recent first. */
export async function getMyCourses(): Promise<CourseCardDTO[]> {
  const user = await requireUser();
  const rows = await prisma.enrollment.findMany({
    where: { userId: user.id, status: "active", course: { isPublished: true } },
    orderBy: { createdAt: "desc" },
    select: {
      courseId: true,
      status: true,
      orderRef: true,
      progress: { select: { lessonId: true, completedAt: true } },
      course: { select: cardSelect },
    },
  });
  return rows
    .map((r) => ({ card: toCard(user, r.course, r), last: Math.max(0, ...r.progress.map((p) => p.completedAt.getTime())) }))
    .filter(({ card }) => card.access.hasAccess && card.progress !== null && card.progress < 100)
    .sort((a, b) => b.last - a.last)
    .map(({ card }) => card);
}

// ---------------------------------------------------------------------------
// Course detail and lessons
// ---------------------------------------------------------------------------

export type LessonSummaryDTO = {
  order: number;
  title: string;
  durationMin: number;
  isPreview: boolean;
  hasVideo: boolean;
  completed: boolean;
  /** The viewer can open it: full access, or a preview lesson. */
  readable: boolean;
};

export type CourseDetailDTO = Omit<CourseCardDTO, "instructor" | "progress"> & {
  description: string;
  isPublished: boolean;
  instructor: { name: string; slug: string; image: string | null; color: string; headline: string | null };
  lessons: LessonSummaryDTO[];
  completedCount: number;
  progress: number;
  /** The lesson to open on Start/Continue. */
  nextLessonOrder: number | null;
};

async function loadCourse(user: SessionUser, slug: string) {
  const course = await prisma.course.findUnique({
    where: { slug },
    include: {
      instructor: { select: { name: true, slug: true, image: true, color: true, headline: true } },
      lessons: { orderBy: { order: "asc" }, select: { id: true, order: true, title: true, durationMin: true, isPreview: true, videoUrl: true } },
    },
  });
  // Drafts exist only for staff.
  if (!course || (!course.isPublished && !user.isStaff)) return null;
  const enrollment = await prisma.enrollment.findUnique({
    where: { courseId_userId: { courseId: course.id, userId: user.id } },
    select: { id: true, status: true, orderRef: true, progress: { select: { lessonId: true } } },
  });
  return { course, enrollment, access: accessFor(user, course, enrollment) };
}

export async function getCourse(slug: string): Promise<CourseDetailDTO | null> {
  const user = await requireUser();
  const loaded = await loadCourse(user, slug);
  if (!loaded) return null;
  const { course, enrollment, access } = loaded;
  const done = new Set(enrollment?.progress.map((p) => p.lessonId));
  const lessons = course.lessons.map((l) => ({
    order: l.order,
    title: l.title,
    durationMin: l.durationMin,
    isPreview: l.isPreview,
    hasVideo: !!l.videoUrl,
    completed: done.has(l.id),
    readable: access.hasAccess || l.isPreview,
  }));
  const completedCount = lessons.filter((l) => l.completed).length;
  const next = lessons.find((l) => !l.completed && l.readable) ?? lessons.find((l) => l.readable) ?? null;
  return {
    slug: course.slug,
    title: course.title,
    summary: course.summary,
    description: course.description,
    kind: kindOf(course.kind),
    level: levelOf(course.level),
    coverImage: course.coverImage,
    isPublished: course.isPublished,
    lessonCount: lessons.length,
    totalMinutes: lessons.reduce((n, l) => n + l.durationMin, 0),
    instructor: course.instructor,
    access,
    lastReviewedAt: course.lastReviewedAt,
    stale: isStale(course.lastReviewedAt),
    lessons,
    completedCount,
    progress: lessons.length ? Math.round((completedCount / lessons.length) * 100) : 0,
    completed: enrollment?.status === "completed",
    nextLessonOrder: next?.order ?? null,
  };
}

export type LessonDTO = {
  course: { slug: string; title: string; access: CourseAccess; isPublished: boolean };
  order: number;
  title: string;
  durationMin: number;
  isPreview: boolean;
  /** Null when locked: the content never leaves the server. */
  content: { body: string; video: { kind: "embed"; embedUrl: string; provider: string } | { kind: "file"; url: string } | null } | null;
  completed: boolean;
  /** Whether the viewer may mark progress (full access only, not preview-only). */
  canTrack: boolean;
  prev: { order: number; title: string } | null;
  next: { order: number; title: string } | null;
  lessons: LessonSummaryDTO[];
};

function videoFor(url: string | null): NonNullable<LessonDTO["content"]>["video"] {
  if (!url) return null;
  const embed = parseVideoUrl(url);
  if (embed) return { kind: "embed", embedUrl: embed.embedUrl, provider: embed.provider };
  return /^https?:\/\//.test(url) ? { kind: "file", url } : null;
}

export async function getLesson(slug: string, order: number): Promise<LessonDTO | null> {
  const user = await requireUser();
  if (!Number.isInteger(order) || order < 1) return null;
  const loaded = await loadCourse(user, slug);
  if (!loaded) return null;
  const { course, enrollment, access } = loaded;
  const idx = course.lessons.findIndex((l) => l.order === order);
  if (idx < 0) return null;
  const summary = course.lessons[idx];
  const readable = access.hasAccess || summary.isPreview;

  const lesson = readable
    ? await prisma.lesson.findUniqueOrThrow({ where: { id: summary.id }, select: { body: true, videoUrl: true } })
    : null;

  const done = new Set(enrollment?.progress.map((p) => p.lessonId));
  const pick = (i: number) => (course.lessons[i] ? { order: course.lessons[i].order, title: course.lessons[i].title } : null);

  return {
    course: { slug: course.slug, title: course.title, access, isPublished: course.isPublished },
    order: summary.order,
    title: summary.title,
    durationMin: summary.durationMin,
    isPreview: summary.isPreview,
    content: lesson ? { body: lesson.body, video: videoFor(lesson.videoUrl) } : null,
    completed: done.has(summary.id),
    canTrack: access.hasAccess,
    prev: pick(idx - 1),
    next: pick(idx + 1),
    lessons: course.lessons.map((l) => ({
      order: l.order,
      title: l.title,
      durationMin: l.durationMin,
      isPreview: l.isPreview,
      hasVideo: !!l.videoUrl,
      completed: done.has(l.id),
      readable: access.hasAccess || l.isPreview,
    })),
  };
}

const progressSchema = z.object({
  slug: z.string().min(1).max(120),
  order: z.coerce.number().int().min(1),
  done: z.boolean(),
});

/** Marks a lesson complete or not. Returns the course's new progress. */
export async function setLessonComplete(raw: unknown): Promise<{ progress: number; completed: boolean }> {
  const user = await requireUser();
  const input = progressSchema.parse(raw);
  const loaded = await loadCourse(user, input.slug);
  if (!loaded) throw new Forbidden("That course isn't available.");
  const { course, access } = loaded;
  if (!access.hasAccess) throw new Forbidden("Unlock this course to track your progress.");
  const lesson = course.lessons.find((l) => l.order === input.order);
  if (!lesson) throw new Forbidden("That lesson doesn't exist.");

  // Created on first progress for free and included courses. A purchase row
  // already exists; upsert keeps its orderRef untouched.
  const enrollment = await prisma.enrollment.upsert({
    where: { courseId_userId: { courseId: course.id, userId: user.id } },
    create: { courseId: course.id, userId: user.id, status: "active" },
    update: {},
    select: { id: true, status: true },
  });
  if (enrollment.status === "refunded") throw new Forbidden("This course was refunded.");

  if (input.done) {
    await prisma.lessonProgress.upsert({
      where: { enrollmentId_lessonId: { enrollmentId: enrollment.id, lessonId: lesson.id } },
      create: { enrollmentId: enrollment.id, lessonId: lesson.id },
      update: {},
    });
  } else {
    await prisma.lessonProgress.deleteMany({ where: { enrollmentId: enrollment.id, lessonId: lesson.id } });
  }

  const doneCount = await prisma.lessonProgress.count({
    where: { enrollmentId: enrollment.id, lessonId: { in: course.lessons.map((l) => l.id) } },
  });
  const completed = course.lessons.length > 0 && doneCount >= course.lessons.length;
  const status = completed ? "completed" : "active";
  if (status !== enrollment.status) await prisma.enrollment.update({ where: { id: enrollment.id }, data: { status } });
  return { progress: course.lessons.length ? Math.round((doneCount / course.lessons.length) * 100) : 0, completed };
}

// ---------------------------------------------------------------------------
// Staff authoring
// ---------------------------------------------------------------------------

export type AdminCourseRowDTO = {
  slug: string;
  title: string;
  kind: CourseKind;
  level: CourseLevel;
  isPublished: boolean;
  minTier: TierId;
  priceLabel: string | null;
  lessonCount: number;
  enrollmentCount: number;
  lastReviewedAt: Date;
  stale: boolean;
};

export async function listAllCourses(): Promise<AdminCourseRowDTO[]> {
  await requireStaff();
  const rows = await prisma.course.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      slug: true,
      title: true,
      kind: true,
      level: true,
      isPublished: true,
      minTier: true,
      priceCents: true,
      currency: true,
      lastReviewedAt: true,
      _count: { select: { lessons: true, enrollments: true } },
    },
  });
  return rows.map((c) => ({
    slug: c.slug,
    title: c.title,
    kind: kindOf(c.kind),
    level: levelOf(c.level),
    isPublished: c.isPublished,
    minTier: parseMinTier(c.minTier),
    priceLabel: c.priceCents > 0 ? formatMoney(c.priceCents, c.currency) : null,
    lessonCount: c._count.lessons,
    enrollmentCount: c._count.enrollments,
    lastReviewedAt: c.lastReviewedAt,
    stale: isStale(c.lastReviewedAt),
  }));
}

export type AdminLessonDTO = {
  id: string;
  order: number;
  title: string;
  body: string;
  videoUrl: string | null;
  durationMin: number;
  isPreview: boolean;
};

export type AdminCourseDTO = {
  slug: string;
  title: string;
  summary: string;
  description: string;
  kind: CourseKind;
  level: CourseLevel;
  coverImage: string | null;
  minTier: TierId;
  priceCents: number;
  currency: Currency;
  isPublished: boolean;
  lastReviewedAt: Date;
  stale: boolean;
  instructorSlug: string;
  instructorName: string;
  lessons: AdminLessonDTO[];
};

export async function getCourseForEditing(slug: string): Promise<AdminCourseDTO | null> {
  await requireStaff();
  const c = await prisma.course.findUnique({
    where: { slug },
    include: {
      instructor: { select: { slug: true, name: true } },
      lessons: { orderBy: { order: "asc" }, select: { id: true, order: true, title: true, body: true, videoUrl: true, durationMin: true, isPreview: true } },
    },
  });
  if (!c) return null;
  return {
    slug: c.slug,
    title: c.title,
    summary: c.summary,
    description: c.description,
    kind: kindOf(c.kind),
    level: levelOf(c.level),
    coverImage: c.coverImage,
    minTier: parseMinTier(c.minTier),
    priceCents: c.priceCents,
    currency: parseCurrency(c.currency),
    isPublished: c.isPublished,
    lastReviewedAt: c.lastReviewedAt,
    stale: isStale(c.lastReviewedAt),
    instructorSlug: c.instructor.slug,
    instructorName: c.instructor.name,
    lessons: c.lessons,
  };
}

const text = (label: string, max: number) =>
  z
    .string({ error: `${label} is required.` })
    .trim()
    .min(1, `${label} is required.`)
    .max(max, `${label} must be ${max} characters or fewer.`);

const dollars = z
  .string()
  .trim()
  .transform((s) => (s === "" ? "0" : s.replace(/^\$/, "")))
  .refine((s) => /^\d{1,5}(\.\d{1,2})?$/.test(s), "Enter a price in dollars, for example 49 or 49.99.")
  .transform((s) => Math.round(Number(s) * 100));

const courseSchema = z
  .object({
    title: text("Title", 120),
    summary: text("Summary", 240),
    description: z.string().trim().max(20_000, "The description is too long."),
    kind: z.enum(COURSE_KINDS, { error: "Choose a kind." }),
    level: z.enum(COURSE_LEVELS, { error: "Choose a level." }),
    minTier: z.enum(COURSE_TIERS, { error: "Choose who it's included for." }),
    price: dollars,
    currency: z.enum(["usd", "cad"]),
    instructor: z.string().trim().max(80).optional(),
  })
  .transform((v) => ({ ...v, price: v.minTier === "free" ? 0 : v.price }));

function slugify(title: string) {
  return (
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "course"
  );
}

async function freeCourseSlug(base: string) {
  const taken = new Set((await prisma.course.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((c) => c.slug));
  if (!taken.has(base)) return base;
  for (let n = 2; ; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
}

async function instructorId(handle: string | undefined, fallback: string) {
  const slug = handle?.replace(/^@/, "").trim();
  if (!slug) return fallback;
  const person = await prisma.user.findUnique({ where: { slug }, select: { id: true } });
  if (!person) throw new Forbidden(`Nobody has the profile handle "${slug}".`);
  return person.id;
}

/** Creates a draft course. Returns its slug. */
export async function createCourse(raw: unknown): Promise<string> {
  const staff = await requireStaff();
  const v = courseSchema.parse(raw);
  const slug = await freeCourseSlug(slugify(v.title));
  await prisma.course.create({
    data: {
      slug,
      title: v.title,
      summary: v.summary,
      description: v.description,
      kind: v.kind,
      level: v.level,
      minTier: v.minTier,
      priceCents: v.price,
      currency: v.currency,
      instructorId: await instructorId(v.instructor, staff.id),
      isPublished: false,
      lastReviewedAt: new Date(),
    },
  });
  return slug;
}

async function courseIdFor(slug: string) {
  const c = await prisma.course.findUnique({ where: { slug }, select: { id: true } });
  if (!c) throw new Forbidden("That course doesn't exist.");
  return c.id;
}

export async function updateCourse(slug: string, raw: unknown) {
  const staff = await requireStaff();
  const id = await courseIdFor(slug);
  const v = courseSchema.parse(raw);
  await prisma.course.update({
    where: { id },
    data: {
      title: v.title,
      summary: v.summary,
      description: v.description,
      kind: v.kind,
      level: v.level,
      minTier: v.minTier,
      priceCents: v.price,
      currency: v.currency,
      instructorId: await instructorId(v.instructor, staff.id),
    },
  });
}

export async function setCoursePublished(slug: string, isPublished: boolean) {
  await requireStaff();
  const id = await courseIdFor(slug);
  if (isPublished) {
    const lessons = await prisma.lesson.count({ where: { courseId: id } });
    if (lessons === 0) throw new Forbidden("Add at least one lesson before publishing.");
  }
  await prisma.course.update({ where: { id }, data: { isPublished } });
}

export async function markCourseReviewed(slug: string) {
  await requireStaff();
  await prisma.course.update({ where: { id: await courseIdFor(slug) }, data: { lastReviewedAt: new Date() } });
}

/** Sets or clears the cover image from a ready "cover" upload. */
export async function setCourseCover(slug: string, uploadId: string | null): Promise<{ url: string | null }> {
  await requireStaff();
  const id = await courseIdFor(slug);
  const url = uploadId ? (await claimUpload(uploadId, ["cover"])).url : null;
  await prisma.course.update({ where: { id }, data: { coverImage: url } });
  return { url };
}

const lessonSchema = z.object({
  title: text("Lesson title", 140),
  body: z.string().trim().max(50_000, "The lesson is too long."),
  videoUrl: z.string().trim().max(500).optional().default(""),
  videoUploadId: z.string().trim().max(60).optional().default(""),
  durationMin: z.coerce.number({ error: "Enter the length in minutes." }).int("Use whole minutes.").min(1, "At least 1 minute.").max(600, "At most 600 minutes."),
  isPreview: z.boolean(),
});

/** Resolves the lesson's video: a fresh upload, the unchanged current value, or a YouTube/Vimeo/Loom link. */
async function resolveVideo(v: z.infer<typeof lessonSchema>, current: string | null): Promise<string | null> {
  if (v.videoUploadId) return (await claimUpload(v.videoUploadId, ["post_video"])).url;
  if (!v.videoUrl) return null;
  if (current && v.videoUrl === current) return current;
  const embed = parseVideoUrl(v.videoUrl);
  if (!embed) throw new Forbidden("Use a YouTube, Vimeo or Loom link, or upload a video file.");
  return embed.watchUrl;
}

export async function addLesson(slug: string, raw: unknown) {
  await requireStaff();
  const courseId = await courseIdFor(slug);
  const v = lessonSchema.parse(raw);
  const videoUrl = await resolveVideo(v, null);
  const last = await prisma.lesson.aggregate({ where: { courseId }, _max: { order: true } });
  await prisma.lesson.create({
    data: { courseId, order: (last._max.order ?? 0) + 1, title: v.title, body: v.body, videoUrl, durationMin: v.durationMin, isPreview: v.isPreview },
  });
}

async function lessonIn(slug: string, lessonId: string) {
  const lesson = await prisma.lesson.findUnique({ where: { id: lessonId }, select: { id: true, courseId: true, order: true, videoUrl: true, course: { select: { slug: true } } } });
  if (!lesson || lesson.course.slug !== slug) throw new Forbidden("That lesson doesn't exist.");
  return lesson;
}

export async function updateLesson(slug: string, lessonId: string, raw: unknown) {
  await requireStaff();
  const lesson = await lessonIn(slug, lessonId);
  const v = lessonSchema.parse(raw);
  const videoUrl = await resolveVideo(v, lesson.videoUrl);
  await prisma.lesson.update({
    where: { id: lesson.id },
    data: { title: v.title, body: v.body, videoUrl, durationMin: v.durationMin, isPreview: v.isPreview },
  });
}

/** Swaps a lesson with its neighbour. The (courseId, order) unique index needs a parking spot. */
export async function moveLesson(slug: string, lessonId: string, direction: "up" | "down") {
  await requireStaff();
  const lesson = await lessonIn(slug, lessonId);
  const neighbour = await prisma.lesson.findFirst({
    where: { courseId: lesson.courseId, order: direction === "up" ? { lt: lesson.order } : { gt: lesson.order } },
    orderBy: { order: direction === "up" ? "desc" : "asc" },
    select: { id: true, order: true },
  });
  if (!neighbour) return;
  await prisma.$transaction([
    prisma.lesson.update({ where: { id: lesson.id }, data: { order: -1 } }),
    prisma.lesson.update({ where: { id: neighbour.id }, data: { order: lesson.order } }),
    prisma.lesson.update({ where: { id: lesson.id }, data: { order: neighbour.order } }),
  ]);
}

/** Deletes a lesson and closes the gap so lesson numbers in URLs stay 1..n. */
export async function deleteLesson(slug: string, lessonId: string) {
  await requireStaff();
  const lesson = await lessonIn(slug, lessonId);
  const after = await prisma.lesson.findMany({
    where: { courseId: lesson.courseId, order: { gt: lesson.order } },
    orderBy: { order: "asc" },
    select: { id: true, order: true },
  });
  await prisma.$transaction([
    prisma.lesson.delete({ where: { id: lesson.id } }),
    ...after.map((l) => prisma.lesson.update({ where: { id: l.id }, data: { order: l.order - 1 } })),
  ]);
}

export const TIER_OPTIONS = COURSE_TIERS.map((t) => [t, t === "free" ? "Everyone (free)" : `${TIERS[t].name} and above`] as const);
