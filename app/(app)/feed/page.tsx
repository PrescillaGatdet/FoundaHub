import Link from "next/link";
import { ArrowRight, CheckCircle2, MessagesSquare } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Composer } from "@/components/feed/Composer";
import { PostCard } from "@/components/feed/PostCard";
import { requireUser } from "@/lib/data/auth";
import { getUpcomingEvents } from "@/lib/data/events";
import { getFeed, parseCursor, parseShow, type FeedQuestionDTO, type FeedShow } from "@/lib/data/feed";
import { getSuggestions } from "@/lib/data/network";
import { FollowButton } from "@/components/network/FollowButton";
import { getWorkspaceLobby } from "@/lib/data/workspace";
import { monthDay, shortAgo } from "@/lib/format";
import { safeTimeZone } from "@/lib/time";
import { formatHours } from "@/lib/workspace/rules";

export const metadata = { title: "Feed" };

const TABS: { show: FeedShow; label: string }[] = [
  { show: "all", label: "All" },
  { show: "following", label: "Following" },
  { show: "updates", label: "Updates" },
  { show: "videos", label: "Videos" },
  { show: "questions", label: "Q&A" },
];

export default async function FeedPage({ searchParams }: { searchParams: Promise<{ show?: string | string[]; after?: string | string[] }> }) {
  const params = await searchParams;
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const show = parseShow(first(params.show));
  const cursor = parseCursor(first(params.after));

  const me = await requireUser();
  const [{ items, nextCursor }, lobby, events, people] = await Promise.all([
    getFeed({ show, cursor }),
    getWorkspaceLobby(),
    getUpcomingEvents({ take: 3 }),
    getSuggestions(3),
  ]);
  const meCard = { name: me.name, image: me.image, color: me.color };
  const tz = safeTimeZone(me.timezone);
  const working = lobby.rooms.flatMap((r) => r.participants.map((p) => ({ ...p, room: r.name })));

  return (
    <div className="flex gap-6">
      <div className="min-w-0 max-w-[620px] flex-1 space-y-3">
        {show === "updates" && (
          <header className="px-1">
            <h1 className="text-xl font-semibold tracking-tight text-ink">Updates</h1>
            <p className="mt-1 text-sm text-muted">Progress reports from founders: what they shipped, the numbers, and where they need a hand.</p>
          </header>
        )}
        <Composer key={show === "updates" ? "update" : "post"} me={meCard} asUpdate={show === "updates"} />

        <nav aria-label="Filter feed" className="flex items-center gap-1 pt-1">
          {TABS.map((t) => {
            const active = t.show === show;
            return (
              <Link
                key={t.show}
                href={t.show === "all" ? "/feed" : `/feed?show=${t.show}`}
                aria-current={active ? "page" : undefined}
                className={`h-8 rounded-md px-3 text-sm font-semibold leading-8 transition-colors ${
                  active ? "bg-ink text-surface" : "text-muted hover:bg-surface-3 hover:text-ink"
                }`}
              >
                {t.label}
              </Link>
            );
          })}
        </nav>

        {items.length === 0 ? (
          <div className="card px-6 py-14 text-center">
            <p className="font-semibold text-ink">Nothing here yet</p>
            <p className="mt-1 text-sm text-muted">
              {show === "videos"
                ? "Share a video in a post and it will show up here."
                : show === "updates"
                  ? "Post a progress update: what you shipped, your numbers, and what you need help with."
                  : show === "following"
                  ? "Follow people from the Network page to see their posts here."
                  : "Be the first to share something."}
            </p>
          </div>
        ) : (
          items.map((item) =>
            item.type === "post" ? (
              <PostCard
                key={item.id}
                id={item.id}
                body={item.body}
                ago={shortAgo(item.createdAt)}
                author={item.author}
                media={item.media}
                update={item.update}
                likeCount={item.likeCount}
                commentCount={item.commentCount}
                likedByMe={item.likedByMe}
                isMine={item.isMine}
                comments={item.comments.map((c) => ({ id: c.id, body: c.body, ago: shortAgo(c.createdAt), author: c.author }))}
                me={meCard}
              />
            ) : (
              <QuestionCard key={item.id} q={item} />
            ),
          )
        )}

        {nextCursor && (
          <div className="pt-2 text-center">
            <Link
              href={`/feed?${new URLSearchParams({ ...(show !== "all" ? { show } : {}), after: nextCursor })}`}
              className="btn-ghost"
            >
              Show older posts
            </Link>
          </div>
        )}
      </div>

      <aside className="hidden w-[300px] shrink-0 space-y-3 xl:block" aria-label="Around Founda">
        <section className="card p-4" aria-labelledby="working-now">
          <div className="flex items-center justify-between">
            <h2 id="working-now" className="section-title">
              Working now
            </h2>
            {working.length > 0 && (
              <span className="flex items-center gap-1.5 text-xs font-semibold text-live">
                <span className="h-1.5 w-1.5 rounded-full bg-live" aria-hidden />
                Live
              </span>
            )}
          </div>
          {working.length === 0 ? (
            <p className="mt-2 text-sm text-muted">Nobody is in a room right now. Start one and others will join you.</p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {working.slice(0, 4).map((p) => (
                <li key={p.slug} className="flex items-center gap-2.5">
                  <Avatar name={p.name} image={p.image} color={p.color} size={32} />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink">{p.name}</p>
                    <p className="truncate text-xs text-muted">{p.goal ?? p.room}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {lobby.viewer && (
            <p className="mt-3 border-t border-line pt-3 text-xs text-muted">
              You&apos;ve focused <span className="font-semibold text-ink">{formatHours(lobby.viewer.stats.weekSeconds)}</span> this week
              {lobby.viewer.stats.streakDays > 1 ? ` · ${lobby.viewer.stats.streakDays}-day streak` : ""}.
            </p>
          )}
          <Link href="/workspace" className="btn-secondary btn-sm mt-3 w-full">
            Open the workspace
          </Link>
        </section>

        {events.length > 0 && (
          <section className="card p-4" aria-labelledby="upcoming">
            <h2 id="upcoming" className="section-title">
              Upcoming events
            </h2>
            <ul className="mt-3 space-y-3">
              {events.map((e) => (
                <li key={e.slug}>
                  <Link href="/events" className="group flex gap-3">
                    <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-md border border-line bg-surface-2 leading-none">
                      <span className="text-[10px] font-semibold uppercase text-brand-text">{monthDay(e.startsAt, tz).month}</span>
                      <span className="mt-0.5 text-base font-semibold text-ink">{monthDay(e.startsAt, tz).day}</span>
                    </span>
                    <span className="min-w-0">
                      <span className="line-clamp-2 text-sm font-medium text-ink group-hover:underline">{e.title}</span>
                      <span className="block text-xs text-muted">
                        {e.isOnline ? "Online" : e.location} · {e.goingCount} going
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/events" className="mt-3 flex items-center gap-1 text-sm font-semibold text-muted hover:text-ink">
              All events <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </section>
        )}

        {people.length > 0 && (
          <section className="card p-4" aria-labelledby="people">
            <h2 id="people" className="section-title">
              People to know
            </h2>
            <ul className="mt-3 space-y-3">
              {people.map((p) => (
                <li key={p.slug} className="flex items-start gap-2.5">
                  <Avatar name={p.name} image={p.image} color={p.color} size={40} />
                  <div className="min-w-0 flex-1">
                    <Link href={`/people/${p.slug}`} className="block truncate text-sm font-semibold text-ink hover:underline">
                      {p.name}
                    </Link>
                    <p className="line-clamp-2 text-xs text-muted">{p.headline}</p>
                    <div className="mt-2">
                      <FollowButton slug={p.slug} name={p.name} initial={false} />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <p className="px-1 text-xs text-subtle">
          <Link href="/privacy" className="hover:underline">
            Privacy
          </Link>
          {" · "}
          <Link href="/terms" className="hover:underline">
            Terms
          </Link>
          {" · "}© {new Date().getFullYear()} Founda
        </p>
      </aside>
    </div>
  );
}

function QuestionCard({ q }: { q: FeedQuestionDTO }) {
  return (
    <article className="card px-4 py-4">
      <div className="flex items-center gap-2 text-xs text-muted">
        <MessagesSquare className="h-3.5 w-3.5 text-brand-text" aria-hidden />
        <span>
          <Link href={`/people/${q.author.slug}`} className="font-semibold text-ink hover:underline">
            {q.author.name}
          </Link>{" "}
          asked a question · {shortAgo(q.createdAt)}
        </span>
      </div>
      <Link href={`/questions/${q.id}`} className="group mt-2 block">
        <h3 className="text-[17px] font-semibold leading-snug text-ink group-hover:underline">{q.title}</h3>
        <p className="mt-1 line-clamp-2 text-sm text-muted">{q.excerpt}</p>
      </Link>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {q.tags.slice(0, 3).map((t) => (
          <Link key={t.slug} href={`/questions?tag=${t.slug}`} className="chip hover:text-ink">
            {t.name}
          </Link>
        ))}
        <span className="ml-auto flex items-center gap-3 text-xs text-muted">
          <span>
            {q.votes} {q.votes === 1 ? "vote" : "votes"}
          </span>
          <span className={`flex items-center gap-1 ${q.status === "answered" ? "font-semibold text-success" : ""}`}>
            {q.status === "answered" && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />}
            {q.answerCount} {q.answerCount === 1 ? "answer" : "answers"}
          </span>
        </span>
      </div>
    </article>
  );
}
