import "server-only";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { parseVideoUrl } from "@/lib/feed/video";
import { Forbidden, requireUser } from "./auth";
import { claimUpload, UploadRejected } from "./uploads";
import { deleteObject, keyFromPublicUrl } from "@/lib/storage";
import { toAuthor, toTag, type AuthorDTO, type TagDTO } from "./dto";

// ---------------------------------------------------------------------------
// Feed
//
// "All Content" is member posts and Q&A questions in one timeline. They stay
// in their own tables and are merged here by date, so Q&A keeps its votes,
// answers and accepted-answer rules. "Updates" is only the posts a founder
// marked as a progress update (kind = "update").
// ---------------------------------------------------------------------------

export const FEED_SHOWS = ["all", "following", "updates", "videos", "questions"] as const;
export type FeedShow = (typeof FEED_SHOWS)[number];

export type FeedCommentDTO = { id: string; body: string; createdAt: Date; author: AuthorDTO };

export type FeedPostDTO = {
  type: "post";
  id: string;
  body: string;
  createdAt: Date;
  author: AuthorDTO & { role: string };
  media: FeedMediaDTO;
  /** Present when the post is a progress update. */
  update: FeedUpdateDTO | null;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  isMine: boolean;
  /** The most recent few, oldest first. */
  comments: FeedCommentDTO[];
};

export type FeedUpdateDTO = { shipped: string | null; metric: string | null; ask: string | null };

function toUpdate(p: { kind: string; updateShipped: string | null; updateMetric: string | null; updateAsk: string | null }): FeedUpdateDTO | null {
  return p.kind === "update" ? { shipped: p.updateShipped, metric: p.updateMetric, ask: p.updateAsk } : null;
}

export type FeedMediaDTO =
  | { kind: "image"; url: string }
  | { kind: "video"; url: string }
  | { kind: "embed"; provider: string; embedUrl: string; watchUrl: string; title: string | null }
  | null;

function toMedia(p: { mediaKind: string | null; mediaUrl: string | null; mediaTitle: string | null }): FeedMediaDTO {
  if (!p.mediaUrl) return null;
  if (p.mediaKind === "image") return { kind: "image", url: p.mediaUrl };
  if (p.mediaKind === "video") return { kind: "video", url: p.mediaUrl };
  if (p.mediaKind === "embed") {
    const v = parseVideoUrl(p.mediaUrl);
    return v ? { kind: "embed", ...v, title: p.mediaTitle } : null;
  }
  return null;
}

export type FeedQuestionDTO = {
  type: "question";
  id: string;
  title: string;
  excerpt: string;
  createdAt: Date;
  author: AuthorDTO;
  votes: number;
  answerCount: number;
  status: string;
  tags: TagDTO[];
};

export type FeedItemDTO = FeedPostDTO | FeedQuestionDTO;

const PAGE = 15;
const INLINE_COMMENTS = 3;

const authorSelect = { slug: true, name: true, headline: true, image: true, color: true } as const;

export function parseShow(raw: string | undefined): FeedShow {
  return (FEED_SHOWS as readonly string[]).includes(raw ?? "") ? (raw as FeedShow) : "all";
}

// Timeline order: newest first, then posts before questions, then id. The
// cursor names the last item shown, so items sharing a timestamp are never
// skipped between pages.
type Cursor = { at: Date; type: "post" | "question"; id: string };

export function encodeCursor(item: { createdAt: Date; type: "post" | "question"; id: string }) {
  return `${item.createdAt.toISOString()}~${item.type}~${item.id}`;
}

export function parseCursor(raw: string | undefined): Cursor | undefined {
  const [iso, type, id] = (raw ?? "").split("~");
  const at = new Date(iso ?? "");
  if (Number.isNaN(at.getTime()) || (type !== "post" && type !== "question") || !id || id.length > 40) return undefined;
  return { at, type, id };
}

const rank = { post: 0, question: 1 } as const;

/** One page of the timeline, newest first. `cursor` continues after an item. */
export async function getFeed(options: { show?: FeedShow; cursor?: Cursor; authorSlug?: string } = {}): Promise<{
  items: FeedItemDTO[];
  nextCursor: string | null;
}> {
  const me = await requireUser();
  const show = options.show ?? "all";
  const c = options.cursor;
  const after = (type: "post" | "question") =>
    c
      ? {
          OR: [
            { createdAt: { lt: c.at } },
            // Same instant: later in the order means a later type, or same type and smaller id.
            ...(rank[type] > rank[c.type] ? [{ createdAt: c.at }] : []),
            ...(type === c.type ? [{ createdAt: c.at, id: { lt: c.id } }] : []),
          ],
        }
      : {};
  const author =
    options.authorSlug || show === "following"
      ? {
          ...(options.authorSlug ? { slug: options.authorSlug } : {}),
          ...(show === "following" ? { followers: { some: { followerId: me.id } } } : {}),
        }
      : undefined;

  const wantPosts = show !== "questions";
  const wantQuestions = show === "all" || show === "following" || show === "questions";

  const [posts, questions] = await Promise.all([
    wantPosts
      ? prisma.feedPost.findMany({
          where: {
            ...after("post"),
            author,
            ...(show === "videos" ? { mediaKind: { in: ["embed", "video"] } } : {}),
            ...(show === "updates" ? { kind: "update" } : {}),
          },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: PAGE,
          include: {
            author: { select: { ...authorSelect, role: true } },
            reactions: { where: { userId: me.id }, select: { userId: true } },
            comments: {
              orderBy: { createdAt: "desc" },
              take: INLINE_COMMENTS,
              select: { id: true, body: true, createdAt: true, author: { select: authorSelect } },
            },
          },
        })
      : [],
    wantQuestions
      ? prisma.question.findMany({
          where: { ...after("question"), author },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: PAGE,
          select: {
            id: true,
            title: true,
            body: true,
            votes: true,
            status: true,
            createdAt: true,
            author: { select: authorSelect },
            tags: { select: { tag: { select: { name: true, slug: true, kind: true, color: true } } } },
            _count: { select: { answers: true } },
          },
        })
      : [],
  ]);

  const items: FeedItemDTO[] = [
    ...posts.map((p): FeedPostDTO => {
      return {
        type: "post",
        id: p.id,
        body: p.body,
        createdAt: p.createdAt,
        author: { ...toAuthor(p.author), role: p.author.role },
        media: toMedia(p),
        update: toUpdate(p),
        likeCount: p.likeCount,
        commentCount: p.commentCount,
        likedByMe: p.reactions.length > 0,
        isMine: p.authorId === me.id,
        comments: p.comments
          .map((c) => ({ id: c.id, body: c.body, createdAt: c.createdAt, author: toAuthor(c.author) }))
          .reverse(),
      };
    }),
    ...questions.map(
      (q): FeedQuestionDTO => ({
        type: "question",
        id: q.id,
        title: q.title,
        excerpt: q.body.length > 220 ? `${q.body.slice(0, 220).trimEnd()}…` : q.body,
        createdAt: q.createdAt,
        author: toAuthor(q.author),
        votes: q.votes,
        answerCount: q._count.answers,
        status: q.status,
        tags: q.tags.map((t) => toTag(t.tag)),
      }),
    ),
  ]
    .sort(
      (a, b) =>
        b.createdAt.getTime() - a.createdAt.getTime() ||
        rank[a.type] - rank[b.type] ||
        (a.id < b.id ? 1 : a.id > b.id ? -1 : 0),
    )
    .slice(0, PAGE);

  // More exists if either source filled a page, or merging cut some items off.
  const more = posts.length === PAGE || questions.length === PAGE || posts.length + questions.length > items.length;
  const last = items[items.length - 1];
  return { items, nextCursor: more && last ? encodeCursor(last) : null };
}

export async function getPostComments(postId: string): Promise<FeedCommentDTO[]> {
  await requireUser();
  const rows = await prisma.feedComment.findMany({
    where: { postId },
    orderBy: { createdAt: "asc" },
    take: 200,
    select: { id: true, body: true, createdAt: true, author: { select: authorSelect } },
  });
  return rows.map((c) => ({ id: c.id, body: c.body, createdAt: c.createdAt, author: toAuthor(c.author) }));
}

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------

const NewPost = z.object({
  body: z.string().trim().max(3000, "Posts are limited to 3,000 characters."),
  videoUrl: z.string().trim().max(500).optional(),
  uploadId: z.string().max(40).optional(),
  isUpdate: z.boolean().optional(),
  shipped: z.string().trim().max(200, "Keep “Shipped” under 200 characters.").optional(),
  metric: z.string().trim().max(80, "Keep “Numbers” under 80 characters.").optional(),
  ask: z.string().trim().max(200, "Keep “Need help with” under 200 characters.").optional(),
});

export async function createPost(raw: unknown): Promise<{ id: string }> {
  const me = await requireUser();
  const input = NewPost.parse(raw);
  const update = input.isUpdate
    ? { kind: "update", updateShipped: input.shipped || null, updateMetric: input.metric || null, updateAsk: input.ask || null }
    : {};
  if (input.isUpdate && !input.body && !input.shipped) throw new InvalidInput("Say what you shipped or write a few lines about your progress.");
  if (input.videoUrl && input.uploadId) throw new InvalidInput("Attach either a file or a video link, not both.");

  let media: { mediaKind: string; mediaUrl: string } | Record<string, never> = {};
  if (input.videoUrl) {
    const video = parseVideoUrl(input.videoUrl);
    if (!video) throw new InvalidInput("Paste a YouTube, Vimeo or Loom link.");
    media = { mediaKind: "embed", mediaUrl: video.watchUrl };
  } else if (input.uploadId) {
    try {
      const file = await claimUpload(input.uploadId, ["post_image", "post_video"]);
      media = { mediaKind: file.purpose === "post_video" ? "video" : "image", mediaUrl: file.url };
    } catch (e) {
      if (e instanceof UploadRejected) throw new InvalidInput(e.message);
      throw e;
    }
  }
  if (!input.body && !("mediaKind" in media) && !input.isUpdate) throw new InvalidInput("Write something first.");

  const post = await prisma.feedPost.create({ data: { authorId: me.id, body: input.body, ...media, ...update } });
  return { id: post.id };
}

export async function deletePost(postId: string): Promise<void> {
  const me = await requireUser();
  const post = await prisma.feedPost.findUnique({
    where: { id: postId },
    select: { authorId: true, mediaKind: true, mediaUrl: true },
  });
  if (!post) return;
  if (post.authorId !== me.id && !me.isStaff) throw new Forbidden("You can only delete your own posts.");
  await prisma.feedPost.delete({ where: { id: postId } });

  // Remove the uploaded file too, so deleted posts don't leave media behind.
  const key = (post.mediaKind === "image" || post.mediaKind === "video") && post.mediaUrl ? keyFromPublicUrl(post.mediaUrl) : null;
  if (key) {
    await deleteObject(key).catch(() => {});
    await prisma.upload.deleteMany({ where: { key } });
  }
}

/** Likes are a row per (post, member); the count is kept in step in one transaction. */
export async function toggleLike(postId: string): Promise<{ liked: boolean; likeCount: number }> {
  const me = await requireUser();
  return prisma.$transaction(async (tx) => {
    const removed = await tx.feedReaction.deleteMany({ where: { postId, userId: me.id } });
    if (removed.count > 0) {
      const p = await tx.feedPost.update({ where: { id: postId }, data: { likeCount: { decrement: 1 } } });
      return { liked: false, likeCount: p.likeCount };
    }
    await tx.feedReaction.create({ data: { postId, userId: me.id } });
    const p = await tx.feedPost.update({ where: { id: postId }, data: { likeCount: { increment: 1 } } });
    return { liked: true, likeCount: p.likeCount };
  });
}

const NewComment = z.object({
  postId: z.string().min(1),
  body: z.string().trim().min(1, "Write a comment first.").max(1500, "Comments are limited to 1,500 characters."),
});

export async function addComment(raw: unknown): Promise<FeedCommentDTO> {
  const me = await requireUser();
  const input = NewComment.parse(raw);
  const [comment] = await prisma.$transaction([
    prisma.feedComment.create({
      data: { postId: input.postId, authorId: me.id, body: input.body },
      select: { id: true, body: true, createdAt: true, author: { select: authorSelect } },
    }),
    prisma.feedPost.update({ where: { id: input.postId }, data: { commentCount: { increment: 1 } } }),
  ]);
  return { id: comment.id, body: comment.body, createdAt: comment.createdAt, author: toAuthor(comment.author) };
}

export class InvalidInput extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidInput";
  }
}
