import "server-only";

import { cache } from "react";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { readingMinutes } from "@/lib/markdown";
import { deleteObject, keyFromPublicUrl } from "@/lib/storage";
import { claimUpload } from "./uploads";
import { Forbidden, getCurrentUser, requireStaff, requireUser, type SessionUser } from "./auth";

// ---------------------------------------------------------------------------
// Blog
//
// Staff write and publish directly. Members write stories that go
// draft → in_review → published, or back to draft with a review note. Authors
// edit only drafts; staff can edit anything. Every rule lives here, so a page
// or action can never skip one.
//
// Unpublished posts carry a placeholder slug ("draft-<uuid>"). The real slug is
// made from the title the first time a post is published and then kept, so a
// post that is unpublished and published again keeps its URL.
// ---------------------------------------------------------------------------

export const POST_STATUSES = ["draft", "in_review", "published"] as const;
export type PostStatus = (typeof POST_STATUSES)[number];
export const STATUS_LABEL: Record<PostStatus, string> = { draft: "Draft", in_review: "In review", published: "Published" };

export const LIMITS = { title: 120, excerpt: 200, body: 40_000, tags: 3 } as const;
const PER_PAGE = 9;
const MAX_UNPUBLISHED_PER_AUTHOR = 20;

/** The public origin, for canonical URLs, Open Graph and the sitemap. */
export function siteUrl() {
  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

const DRAFT_SLUG = /^draft-[0-9a-f-]{36}$/;
const draftSlug = () => `draft-${crypto.randomUUID()}`;

// ---------------------------------------------------------------------------
// DTOs
// ---------------------------------------------------------------------------

export type AuthorDTO = { slug: string; name: string; headline: string | null; bio: string | null; image: string | null; color: string };
export type TagDTO = { id: string; name: string; slug: string };

export type PostCardDTO = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverImage: string | null;
  publishedAt: Date;
  readingMinutes: number;
  author: AuthorDTO;
  tags: TagDTO[];
};

export type PostDTO = PostCardDTO & { body: string };

export type StoryDTO = {
  id: string;
  slug: string | null; // the public slug, once the post has one
  title: string;
  excerpt: string;
  body: string;
  coverImage: string | null;
  status: PostStatus;
  reviewNote: string | null;
  submittedAt: Date | null;
  publishedAt: Date | null;
  createdAt: Date;
  readingMinutes: number;
  viewCount: number;
  author: AuthorDTO;
  tags: TagDTO[];
};

const authorSelect = { slug: true, name: true, headline: true, bio: true, image: true, color: true } as const;
const postInclude = {
  author: { select: authorSelect },
  tags: { select: { tag: { select: { id: true, name: true, slug: true } } } },
} as const;

type PostRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  coverImage: string | null;
  status: string;
  reviewNote: string | null;
  submittedAt: Date | null;
  publishedAt: Date | null;
  createdAt: Date;
  readingMinutes: number;
  viewCount: number;
  author: AuthorDTO;
  tags: { tag: TagDTO }[];
};

const pickAuthor = (a: AuthorDTO): AuthorDTO => ({ slug: a.slug, name: a.name, headline: a.headline, bio: a.bio, image: a.image, color: a.color });

const toCard = (p: PostRow): PostCardDTO => ({
  id: p.id,
  slug: p.slug,
  title: p.title,
  excerpt: p.excerpt,
  coverImage: p.coverImage,
  publishedAt: p.publishedAt ?? p.createdAt,
  readingMinutes: p.readingMinutes,
  author: pickAuthor(p.author),
  tags: p.tags.map((t) => t.tag),
});

const toStory = (p: PostRow): StoryDTO => ({
  id: p.id,
  slug: DRAFT_SLUG.test(p.slug) ? null : p.slug,
  title: p.title,
  excerpt: p.excerpt,
  body: p.body,
  coverImage: p.coverImage,
  status: (POST_STATUSES as readonly string[]).includes(p.status) ? (p.status as PostStatus) : "draft",
  reviewNote: p.reviewNote,
  submittedAt: p.submittedAt,
  publishedAt: p.publishedAt,
  createdAt: p.createdAt,
  readingMinutes: p.readingMinutes,
  viewCount: p.viewCount,
  author: pickAuthor(p.author),
  tags: p.tags.map((t) => t.tag),
});

// ---------------------------------------------------------------------------
// Public reads (no sign-in)
// ---------------------------------------------------------------------------

export async function listPublishedPosts(opts: { tag?: string; page?: number } = {}) {
  const tag = opts.tag ? await prisma.tag.findUnique({ where: { slug: opts.tag }, select: { id: true, name: true, slug: true } }) : null;
  const where = { status: "published", ...(tag && { tags: { some: { tagId: tag.id } } }) };
  const total = await prisma.post.count({ where });
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const page = Math.min(Math.max(1, Math.floor(opts.page ?? 1)), pages);
  const rows = await prisma.post.findMany({
    where,
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    skip: (page - 1) * PER_PAGE,
    take: PER_PAGE,
    include: postInclude,
  });
  return { posts: rows.map(toCard), total, page, pages, tag };
}

/** Tags that have at least one published post, most used first. */
export async function listBlogTags(): Promise<TagDTO[]> {
  const tags = await prisma.tag.findMany({
    where: { posts: { some: { post: { status: "published" } } } },
    select: { id: true, name: true, slug: true, _count: { select: { posts: { where: { post: { status: "published" } } } } } },
  });
  return tags.sort((a, b) => b._count.posts - a._count.posts || a.name.localeCompare(b.name)).map(({ id, name, slug }) => ({ id, name, slug }));
}

/** A published post by slug, or null. Drafts and posts in review are never public. */
export const getPublishedPost = cache(async (slug: string): Promise<PostDTO | null> => {
  if (!slug || slug.length > 200) return null;
  const p = await prisma.post.findUnique({ where: { slug }, include: postInclude });
  if (!p || p.status !== "published") return null;
  return { ...toCard(p), body: p.body };
});

/** One cheap UPDATE; call it from `after()` so it never slows the page. */
export async function recordView(postId: string) {
  await prisma.post.updateMany({ where: { id: postId, status: "published" }, data: { viewCount: { increment: 1 } } });
}

/** Up to `limit` other published posts, those sharing a tag first. */
export async function getRelatedPosts(post: { id: string; tags: { id: string }[] }, limit = 3): Promise<PostCardDTO[]> {
  const tagIds = post.tags.map((t) => t.id);
  const shared = tagIds.length
    ? await prisma.post.findMany({
        where: { status: "published", id: { not: post.id }, tags: { some: { tagId: { in: tagIds } } } },
        orderBy: { publishedAt: "desc" },
        take: limit,
        include: postInclude,
      })
    : [];
  const rest =
    shared.length < limit
      ? await prisma.post.findMany({
          where: { status: "published", id: { notIn: [post.id, ...shared.map((p) => p.id)] } },
          orderBy: { publishedAt: "desc" },
          take: limit - shared.length,
          include: postInclude,
        })
      : [];
  return [...shared, ...rest].map(toCard);
}

/** For the sitemap. */
export async function listPublishedSlugs() {
  const rows = await prisma.post.findMany({
    where: { status: "published" },
    orderBy: { publishedAt: "desc" },
    select: { slug: true, publishedAt: true, createdAt: true },
  });
  return rows.map((r) => ({ slug: r.slug, updatedAt: r.publishedAt ?? r.createdAt }));
}

// ---------------------------------------------------------------------------
// Members: my stories
// ---------------------------------------------------------------------------

/** Every Tag row, for the editor's picker. */
export async function listAllTags(): Promise<TagDTO[]> {
  await requireUser();
  return prisma.tag.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, slug: true } });
}

export async function getMyStories(): Promise<StoryDTO[]> {
  const me = await requireUser();
  const rows = await prisma.post.findMany({
    where: { authorId: me.id },
    orderBy: { createdAt: "desc" },
    include: postInclude,
  });
  const order: Record<string, number> = { in_review: 0, draft: 1, published: 2 };
  return rows.map(toStory).sort((a, b) => order[a.status] - order[b.status]);
}

async function loadOwnOrStaff(id: string, me: SessionUser) {
  const p = await prisma.post.findUnique({
    where: { id },
    include: { ...postInclude, author: { select: { ...authorSelect, id: true, isStaff: true } } },
  });
  if (!p) return null;
  if (p.author.id === me.id) return p;
  // Staff see members' stories once they are sent for review; a member's
  // draft stays private to them.
  if (me.isStaff && (p.status !== "draft" || p.author.isStaff)) return p;
  return null;
}

/**
 * A post its author or a staff member may look at, in any status: for the
 * preview page and the editor. `canEdit` says whether the editor may save.
 */
export async function getStoryForAuthor(id: string): Promise<(StoryDTO & { canEdit: boolean; isOwn: boolean }) | null> {
  const me = await requireUser();
  if (!id || id.length > 64) return null;
  const p = await loadOwnOrStaff(id, me);
  if (!p) return null;
  const story = toStory(p);
  return { ...story, canEdit: me.isStaff || story.status === "draft", isOwn: p.author.id === me.id };
}

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} can be at most ${max} characters.`)
    .default("");

const StoryInput = z.object({
  id: z.string().max(64).optional(),
  title: z.string().trim().min(3, "Give your story a title.").max(LIMITS.title, `Keep the title under ${LIMITS.title} characters.`),
  excerpt: optionalText(LIMITS.excerpt, "The summary"),
  body: optionalText(LIMITS.body, "The story"),
  coverUploadId: z.string().max(64).optional(),
  removeCover: z.boolean().default(false),
  tagIds: z.array(z.string().max(64)).max(LIMITS.tags, `Pick up to ${LIMITS.tags} topics.`).default([]),
});

/** What a post needs before it can be reviewed or published. */
function assertReady(p: { title: string; excerpt: string; body: string }) {
  if (p.title.trim().length < 10) throw new BlogRuleError("Give your story a title of at least 10 characters before sending it.");
  if (p.excerpt.trim().length < 20) throw new BlogRuleError("Add a one- or two-sentence summary before sending it.");
  if (p.body.trim().split(/\s+/).length < 150) throw new BlogRuleError("Stories need at least 150 words before they can be reviewed.");
}

export class BlogRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "BlogRuleError";
  }
}

/**
 * Creates or updates a post. Members can only save their own drafts; staff
 * can save any post. Returns the post id.
 */
export async function saveStory(raw: unknown): Promise<{ id: string }> {
  const me = await requireUser();
  const input = StoryInput.parse(raw);

  const tagIds = [...new Set(input.tagIds)];
  if (tagIds.length) {
    const found = await prisma.tag.count({ where: { id: { in: tagIds } } });
    if (found !== tagIds.length) throw new BlogRuleError("One of those topics no longer exists. Pick again.");
  }

  const existing = input.id ? await loadOwnOrStaff(input.id, me) : null;
  if (input.id && !existing) throw new Forbidden("That story isn't yours.");
  if (existing && !me.isStaff && existing.status !== "draft") {
    throw new BlogRuleError(
      existing.status === "in_review" ? "This story is in review. Withdraw it to make changes." : "Published stories can only be changed by the Founda team.",
    );
  }
  if (!existing) {
    const open = await prisma.post.count({ where: { authorId: me.id, status: { not: "published" } } });
    if (open >= MAX_UNPUBLISHED_PER_AUTHOR) throw new BlogRuleError("You have a lot of unfinished stories. Finish or delete one first.");
  }

  // Claim the new cover before writing, so a bad upload changes nothing.
  const cover = input.coverUploadId ? (await claimUpload(input.coverUploadId, ["cover"])).url : undefined;
  const coverImage = cover ?? (input.removeCover ? null : undefined);

  const data = {
    title: input.title,
    excerpt: input.excerpt,
    body: input.body,
    readingMinutes: readingMinutes(input.body),
    ...(coverImage !== undefined && { coverImage }),
  };

  let id: string;
  if (existing) {
    // The status guard makes a save that races a submit fail instead of
    // quietly editing a post that is now in review.
    const res = await prisma.post.updateMany({
      where: { id: existing.id, ...(me.isStaff ? {} : { status: "draft", authorId: me.id }) },
      data,
    });
    if (res.count !== 1) throw new BlogRuleError("This story changed while you were editing. Reload and try again.");
    await prisma.$transaction([
      prisma.postTag.deleteMany({ where: { postId: existing.id } }),
      prisma.postTag.createMany({ data: tagIds.map((tagId) => ({ postId: existing.id, tagId })) }),
    ]);
    id = existing.id;
    if (coverImage !== undefined && existing.coverImage && existing.coverImage !== coverImage) await removeFile(existing.coverImage);
  } else {
    const created = await prisma.post.create({
      data: {
        ...data,
        slug: draftSlug(),
        authorId: me.id,
        status: "draft",
        tags: { create: tagIds.map((tagId) => ({ tagId })) },
      },
      select: { id: true },
    });
    id = created.id;
  }
  return { id };
}

async function removeFile(url: string) {
  const key = keyFromPublicUrl(url);
  if (!key) return;
  await deleteObject(key).catch(() => {});
  await prisma.upload.deleteMany({ where: { key } });
}

/** Author: draft → in_review. */
export async function submitStory(id: string) {
  const me = await requireUser();
  const p = await prisma.post.findUnique({ where: { id }, select: { authorId: true, status: true, title: true, excerpt: true, body: true } });
  if (!p || p.authorId !== me.id) throw new Forbidden("That story isn't yours.");
  if (p.status !== "draft") throw new BlogRuleError("Only drafts can be sent for review.");
  assertReady(p);
  const res = await prisma.post.updateMany({
    where: { id, authorId: me.id, status: "draft" },
    data: { status: "in_review", submittedAt: new Date(), reviewNote: null },
  });
  if (res.count !== 1) throw new BlogRuleError("This story changed. Reload and try again.");
}

/** Author: in_review → draft, so they can edit again. */
export async function withdrawStory(id: string) {
  const me = await requireUser();
  const res = await prisma.post.updateMany({
    where: { id, authorId: me.id, status: "in_review" },
    data: { status: "draft", submittedAt: null },
  });
  if (res.count !== 1) throw new BlogRuleError("Only a story waiting for review can be withdrawn.");
}

/** Author: delete one of their own drafts. */
export async function deleteStory(id: string) {
  const me = await requireUser();
  const p = await prisma.post.findUnique({ where: { id }, select: { authorId: true, status: true, coverImage: true } });
  if (!p || p.authorId !== me.id) throw new Forbidden("That story isn't yours.");
  if (p.status !== "draft") throw new BlogRuleError(p.status === "published" ? "Published stories can't be deleted here." : "Withdraw this story from review before deleting it.");
  const res = await prisma.post.deleteMany({ where: { id, authorId: me.id, status: "draft" } });
  if (res.count !== 1) throw new BlogRuleError("This story changed. Reload and try again.");
  if (p.coverImage) await removeFile(p.coverImage);
}

// ---------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------

export async function getReviewQueue() {
  const me = await requireStaff();
  const [inReview, staffDrafts, published] = await Promise.all([
    prisma.post.findMany({ where: { status: "in_review" }, orderBy: { submittedAt: "asc" }, include: postInclude }),
    // Members' drafts are private; staff only see drafts from the team.
    prisma.post.findMany({
      where: { status: "draft", OR: [{ authorId: me.id }, { author: { isStaff: true } }] },
      orderBy: { createdAt: "desc" },
      include: postInclude,
    }),
    prisma.post.findMany({ where: { status: "published" }, orderBy: { publishedAt: "desc" }, include: postInclude }),
  ]);
  return { inReview: inReview.map(toStory), drafts: staffDrafts.map(toStory), published: published.map(toStory) };
}

function slugify(title: string) {
  return (
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/['’]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)
      .replace(/-+$/, "") || "post"
  );
}

async function freePostSlug(title: string) {
  const base = slugify(title);
  const taken = new Set((await prisma.post.findMany({ where: { slug: { startsWith: base } }, select: { slug: true } })).map((p) => p.slug));
  if (!taken.has(base)) return base;
  for (let n = 2; n < 1000; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
  return `${base}-${crypto.randomUUID().slice(0, 8)}`;
}

async function notify(userId: string, actorId: string, title: string, href: string) {
  if (userId === actorId) return;
  await prisma.notification.create({ data: { userId, actorId, kind: "blog", title, href } });
}

/**
 * Staff: draft or in_review → published. Members' stories must be in review
 * (a member's private draft can't be published over their head).
 */
export async function publishPost(id: string): Promise<{ slug: string }> {
  const me = await requireStaff();
  const p = await prisma.post.findUnique({
    where: { id },
    select: { slug: true, status: true, title: true, excerpt: true, body: true, publishedAt: true, authorId: true, author: { select: { isStaff: true } } },
  });
  if (!p) throw new BlogRuleError("That post no longer exists.");
  if (p.status === "published") return { slug: p.slug };
  if (p.status === "draft" && !p.author.isStaff) throw new BlogRuleError("This member hasn't sent their story for review yet.");
  assertReady(p);

  for (let attempt = 0; attempt < 3; attempt++) {
    const slug = DRAFT_SLUG.test(p.slug) ? await freePostSlug(p.title) : p.slug;
    try {
      const res = await prisma.post.updateMany({
        where: { id, status: p.status },
        data: { status: "published", slug, publishedAt: p.publishedAt ?? new Date(), reviewNote: null },
      });
      if (res.count !== 1) throw new BlogRuleError("This post changed. Reload and try again.");
      await notify(p.authorId, me.id, `Your story "${p.title}" is published`, `/blog/${slug}`);
      return { slug };
    } catch (e) {
      // Another post took the slug between the check and the write: try again.
      if ((e as { code?: string }).code !== "P2002") throw e;
    }
  }
  throw new BlogRuleError("Couldn't make a web address for this post. Change the title slightly and try again.");
}

const NoteInput = z.object({
  id: z.string().min(1).max(64),
  note: z.string().trim().min(10, "Write a short note so the author knows what to change.").max(1000, "Keep the note under 1,000 characters."),
});

/** Staff: in_review → draft, with a note for the author. */
export async function sendBackPost(raw: unknown) {
  const me = await requireStaff();
  const { id, note } = NoteInput.parse(raw);
  const p = await prisma.post.findUnique({ where: { id }, select: { title: true, authorId: true } });
  const res = await prisma.post.updateMany({
    where: { id, status: "in_review" },
    data: { status: "draft", reviewNote: note, submittedAt: null },
  });
  if (!p || res.count !== 1) throw new BlogRuleError("Only stories waiting for review can be sent back.");
  await notify(p.authorId, me.id, `The Founda team left notes on "${p.title}"`, `/stories/${id}/edit`);
}

/** Staff: published → draft. The slug is kept for when it is published again. */
export async function unpublishPost(id: string) {
  const me = await requireStaff();
  const p = await prisma.post.findUnique({ where: { id }, select: { title: true, authorId: true } });
  const res = await prisma.post.updateMany({ where: { id, status: "published" }, data: { status: "draft" } });
  if (!p || res.count !== 1) throw new BlogRuleError("That post isn't published.");
  await notify(p.authorId, me.id, `Your story "${p.title}" was unpublished. It's back in your drafts.`, `/stories`);
}

/** Whether the signed-in visitor (if any) is staff. Pages use it for links only. */
export async function viewerIsStaff() {
  return (await getCurrentUser())?.isStaff ?? false;
}
