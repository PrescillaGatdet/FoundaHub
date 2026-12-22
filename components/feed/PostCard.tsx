"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Heart, MessageCircle, MoreHorizontal, Play, Trash2, TrendingUp } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Popover } from "@/components/ui/Popover";
import { addCommentAction, deletePostAction, loadCommentsAction, toggleLikeAction } from "@/app/feed-actions";

type Author = { slug: string; name: string; headline: string | null; image: string | null; color: string };
type Comment = { id: string; body: string; ago: string; author: Author };

export type PostCardProps = {
  id: string;
  body: string;
  ago: string;
  author: Author & { role: string };
  media:
    | { kind: "image"; url: string }
    | { kind: "video"; url: string }
    | { kind: "embed"; provider: string; embedUrl: string; watchUrl: string; title: string | null }
    | null;
  update: { shipped: string | null; metric: string | null; ask: string | null } | null;
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  isMine: boolean;
  comments: Comment[];
  me: { name: string; image: string | null; color: string };
};

const LONG = 420;

export function PostCard(props: PostCardProps) {
  const { id, body, ago, author, media, update, me } = props;
  const [expanded, setExpanded] = useState(body.length <= LONG);
  // Local state, confirmed by the server's answer: the feed isn't re-fetched
  // after a like, so an optimistic value would snap back to the old props.
  const [like, setLike] = useState({ liked: props.likedByMe, count: props.likeCount });
  const [comments, setComments] = useState(props.comments);
  const [commentCount, setCommentCount] = useState(props.commentCount);
  const [showComments, setShowComments] = useState(props.comments.length > 0);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [removed, setRemoved] = useState(false);

  if (removed) return null;

  const onLike = () => {
    const previous = like;
    setLike({ liked: !like.liked, count: like.count + (like.liked ? -1 : 1) });
    start(async () => {
      try {
        const res = await toggleLikeAction(id);
        setLike({ liked: res.liked, count: res.likeCount });
      } catch {
        setLike(previous);
      }
    });
  };

  const onComment = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    start(async () => {
      const res = await addCommentAction(id, text);
      if ("error" in res && res.error) return setError(res.error);
      if ("comment" in res && res.comment) {
        setComments((c) => [...c, { ...res.comment, ago: "just now" }]);
        setCommentCount((n) => n + 1);
        setDraft("");
        setError(null);
      }
    });
  };

  const loadAll = () =>
    start(async () => {
      const all = await loadCommentsAction(id);
      setComments(all.map((c) => ({ ...c, ago: relative(c.createdAt) })));
    });

  return (
    <article className="card">
      <header className="flex items-start gap-3 px-4 pt-4">
        <Link href={`/people/${author.slug}`} className="shrink-0 rounded-full">
          <Avatar name={author.name} image={author.image} color={author.color} size={44} />
        </Link>
        <div className="min-w-0 flex-1">
          <Link href={`/people/${author.slug}`} className="font-semibold text-ink hover:underline">
            {author.name}
          </Link>
          {author.headline && <p className="truncate text-xs text-muted">{author.headline}</p>}
          <p className="flex items-center gap-1.5 text-xs text-subtle">
            {ago}
            {update && (
              <>
                <span aria-hidden>·</span>
                <span className="inline-flex items-center gap-1 font-semibold text-brand-text">
                  <TrendingUp className="h-3 w-3" aria-hidden />
                  Progress update
                </span>
              </>
            )}
          </p>
        </div>
        {props.isMine && (
          <Popover
            label="Post options"
            width="w-44"
            buttonClassName="grid h-8 w-8 place-items-center rounded-md text-subtle hover:bg-surface-3 hover:text-ink"
            button={<MoreHorizontal className="h-[18px] w-[18px]" aria-hidden />}
          >
            {(close) => (
              <div className="p-1.5">
                <button
                  type="button"
                  className="flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-sm font-medium text-danger hover:bg-danger-soft"
                  onClick={() => {
                    close();
                    if (!confirm("Delete this post? This can't be undone.")) return;
                    setRemoved(true);
                    start(() => deletePostAction(id));
                  }}
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                  Delete post
                </button>
              </div>
            )}
          </Popover>
        )}
      </header>

      {update && (update.shipped || update.metric || update.ask) && (
        <dl className="mx-4 mt-3 divide-y divide-line rounded-md border border-line bg-surface-2 text-sm">
          {[
            ["Shipped", update.shipped],
            ["Numbers", update.metric],
            ["Need help with", update.ask],
          ].map(([label, value]) =>
            value ? (
              <div key={label} className="flex gap-3 px-3 py-2">
                <dt className="w-28 shrink-0 text-xs font-semibold uppercase tracking-wide leading-5 text-subtle">{label}</dt>
                <dd className={`min-w-0 break-words text-ink ${label === "Numbers" ? "font-semibold tabular-nums" : ""}`}>{value}</dd>
              </div>
            ) : null,
          )}
        </dl>
      )}

      {body && (
        <div className="px-4 pt-3">
          <p className="whitespace-pre-line break-words text-[15px] leading-relaxed text-ink">
            {expanded ? body : `${body.slice(0, LONG).trimEnd()}…`}
          </p>
          {!expanded && (
            <button type="button" onClick={() => setExpanded(true)} className="mt-1 text-sm font-semibold text-muted hover:text-ink">
              See more
            </button>
          )}
        </div>
      )}

      {media?.kind === "embed" && <VideoEmbed video={media} />}
      {media?.kind === "image" && (
        <a href={media.url} target="_blank" rel="noopener noreferrer" className="mt-3 block border-y border-line bg-surface-2">
          {/* eslint-disable-next-line @next/next/no-img-element -- member upload, already resized */}
          <img src={media.url} alt="" loading="lazy" className="mx-auto max-h-[520px] w-full object-contain" />
        </a>
      )}
      {media?.kind === "video" && (
        <div className="mt-3 border-y border-line bg-black">
          <video src={media.url} controls playsInline preload="metadata" className="mx-auto max-h-[520px] w-full" />
        </div>
      )}

      <div className="mt-3 flex items-center justify-between px-4 text-xs text-subtle">
        <span>{like.count > 0 ? `${like.count} ${like.count === 1 ? "like" : "likes"}` : ""}</span>
        {commentCount > 0 && (
          <button type="button" onClick={() => setShowComments(true)} className="hover:text-ink hover:underline">
            {commentCount} {commentCount === 1 ? "comment" : "comments"}
          </button>
        )}
      </div>

      <div className="mx-4 mt-2 flex border-t border-line py-1">
        <button
          type="button"
          onClick={onLike}
          aria-pressed={like.liked}
          className={`flex h-10 flex-1 items-center justify-center gap-2 rounded-md text-sm font-semibold transition-colors hover:bg-surface-3 ${
            like.liked ? "text-brand-text" : "text-muted"
          }`}
        >
          <Heart className={`h-[18px] w-[18px] ${like.liked ? "fill-current" : ""}`} aria-hidden />
          Like
        </button>
        <button
          type="button"
          onClick={() => setShowComments(true)}
          className="flex h-10 flex-1 items-center justify-center gap-2 rounded-md text-sm font-semibold text-muted transition-colors hover:bg-surface-3"
        >
          <MessageCircle className="h-[18px] w-[18px]" aria-hidden />
          Comment
        </button>
      </div>

      {showComments && (
        <div className="space-y-3 border-t border-line px-4 py-3">
          <form onSubmit={onComment} className="flex items-start gap-2.5">
            <Avatar name={me.name} image={me.image} color={me.color} size={32} />
            <div className="flex-1">
              <label htmlFor={`c-${id}`} className="sr-only">
                Add a comment
              </label>
              <div className="flex gap-2">
                <input
                  id={`c-${id}`}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Add a comment"
                  maxLength={1500}
                  className="h-9 w-full rounded-full border border-line-strong bg-surface px-4 text-sm text-ink placeholder:text-subtle outline-none focus:border-brand"
                />
                {draft.trim() && (
                  <button type="submit" disabled={pending} className="btn-primary btn-sm rounded-full">
                    Reply
                  </button>
                )}
              </div>
              {error && <p className="mt-1 text-xs text-danger">{error}</p>}
            </div>
          </form>

          {comments.length < commentCount && (
            <button type="button" onClick={loadAll} disabled={pending} className="text-sm font-semibold text-muted hover:text-ink">
              Show all {commentCount} comments
            </button>
          )}

          <ul className="space-y-3">
            {comments.map((c) => (
              <li key={c.id} className="flex gap-2.5">
                <Link href={`/people/${c.author.slug}`} className="shrink-0 rounded-full">
                  <Avatar name={c.author.name} image={c.author.image} color={c.author.color} size={32} />
                </Link>
                <div className="min-w-0 flex-1 rounded-lg bg-surface-2 px-3 py-2">
                  <div className="flex items-baseline justify-between gap-2">
                    <Link href={`/people/${c.author.slug}`} className="truncate text-[13px] font-semibold text-ink hover:underline">
                      {c.author.name}
                    </Link>
                    <span className="shrink-0 text-xs text-subtle">{c.ago}</span>
                  </div>
                  {c.author.headline && <p className="truncate text-xs text-subtle">{c.author.headline}</p>}
                  <p className="mt-1 whitespace-pre-line break-words text-sm text-ink">{c.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </article>
  );
}

/** Shows a poster first and loads the provider's player only on click. */
function VideoEmbed({ video }: { video: Extract<PostCardProps["media"], { kind: "embed" }> }) {
  const [playing, setPlaying] = useState(false);
  const ytId = video.provider === "youtube" ? video.embedUrl.split("/embed/")[1] : null;

  return (
    <div className="mt-3 border-y border-line bg-black">
      <div className="relative aspect-video">
        {playing || !ytId ? (
          <iframe
            src={`${video.embedUrl}${video.embedUrl.includes("?") ? "&" : "?"}autoplay=${playing ? 1 : 0}`}
            title={video.title ?? "Video"}
            className="absolute inset-0 h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 h-full w-full" aria-label={`Play ${video.title ?? "video"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- provider thumbnail */}
            <img src={`https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`} alt="" className="h-full w-full object-cover opacity-90 transition-opacity group-hover:opacity-100" />
            <span className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/70 text-white transition-transform group-hover:scale-105">
              <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden />
            </span>
          </button>
        )}
      </div>
      {video.title && (
        <div className="bg-surface-2 px-4 py-2.5">
          <p className="truncate text-sm font-semibold text-ink">{video.title}</p>
          <p className="text-xs capitalize text-subtle">{video.provider}</p>
        </div>
      )}
    </div>
  );
}

function relative(d: Date) {
  const s = Math.floor((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  if (s < 604800) return `${Math.floor(s / 86400)}d`;
  return new Date(d).toLocaleDateString("en-CA", { month: "short", day: "numeric" });
}
