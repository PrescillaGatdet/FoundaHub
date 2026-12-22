import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, CalendarDays, Globe, MapPin, Pencil, Star } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { PostCard } from "@/components/feed/PostCard";
import { requireUser } from "@/lib/data/auth";
import { getFeed } from "@/lib/data/feed";
import { getProfile } from "@/lib/data/people";
import { getFollowStats } from "@/lib/data/network";
import { FollowButton } from "@/components/network/FollowButton";
import { shortAgo } from "@/lib/format";
import { formatHours } from "@/lib/workspace/rules";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const p = await getProfile(slug);
  return { title: p ? p.name : "Profile" };
}

export default async function ProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [profile, me, follow] = await Promise.all([getProfile(slug), requireUser(), getFollowStats(slug)]);
  if (!profile || !follow) notFound();

  const { items } = await getFeed({ authorSlug: slug });
  const meCard = { name: me.name, image: me.image, color: me.color };
  const host = profile.website ? safeHost(profile.website) : null;

  return (
    <div className="flex gap-6">
      <div className="min-w-0 max-w-[720px] flex-1 space-y-3">
        <section className="card overflow-hidden" aria-labelledby="profile-name">
          {profile.coverImage ? (
            // eslint-disable-next-line @next/next/no-img-element -- member upload, already resized
            <img src={profile.coverImage} alt="" className="h-28 w-full object-cover sm:h-36" />
          ) : (
            <div className="h-28 sm:h-36" style={{ background: `color-mix(in srgb, ${profile.color} 22%, var(--surface-3))` }} />
          )}
          <div className="px-5 pb-5 sm:px-6">
            <div className="-mt-12 flex items-end justify-between gap-3 sm:-mt-14">
              <Avatar
                name={profile.name}
                image={profile.image}
                color={profile.color}
                size={112}
                className="ring-4 ring-[var(--surface)]"
              />
              <div className="flex gap-2 pb-1">
                {profile.isMe ? (
                  <Link href="/settings" className="btn-ghost btn-sm">
                    <Pencil className="h-3.5 w-3.5" aria-hidden />
                    Edit profile
                  </Link>
                ) : (
                  <>
                    <FollowButton slug={profile.slug} name={profile.name} initial={follow.isFollowing} />
                    {profile.mentor && (
                      <Link href={`/mentors/${profile.slug}`} className="btn-primary btn-sm">
                        Book a session
                      </Link>
                    )}
                  </>
                )}
              </div>
            </div>

            <h1 id="profile-name" className="mt-3 text-2xl font-semibold tracking-tight text-ink">
              {profile.name}
            </h1>
            {profile.headline && <p className="mt-0.5 text-[15px] text-ink">{profile.headline}</p>}
            <p className="mt-2 text-sm text-muted">
              <Link href={profile.isMe ? "/network?view=followers" : "/network"} className="hover:underline">
                <span className="font-semibold text-ink">{follow.followers}</span> {follow.followers === 1 ? "follower" : "followers"}
              </Link>
              {" · "}
              <Link href={profile.isMe ? "/network?view=following" : "/network"} className="hover:underline">
                <span className="font-semibold text-ink">{follow.following}</span> following
              </Link>
              {follow.followsYou && !profile.isMe && <span className="ml-2 chip h-5">Follows you</span>}
            </p>

            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-muted">
              <li className="chip h-6 bg-brand-soft text-brand-text">{profile.role}</li>
              {profile.company && (
                <li className="flex items-center gap-1.5">
                  <Building2 className="h-4 w-4 text-subtle" aria-hidden />
                  {profile.company}
                </li>
              )}
              {profile.location && (
                <li className="flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-subtle" aria-hidden />
                  {profile.location}
                </li>
              )}
              {host && (
                <li className="flex items-center gap-1.5">
                  <Globe className="h-4 w-4 text-subtle" aria-hidden />
                  <a href={profile.website!} target="_blank" rel="noopener noreferrer nofollow" className="link font-medium">
                    {host}
                  </a>
                </li>
              )}
              <li className="flex items-center gap-1.5">
                <CalendarDays className="h-4 w-4 text-subtle" aria-hidden />
                Joined {profile.joinedAt.toLocaleDateString("en-CA", { month: "long", year: "numeric" })}
              </li>
            </ul>
          </div>
        </section>

        {(profile.bio || profile.isMe) && (
          <section className="card p-5 sm:p-6" aria-labelledby="about">
            <h2 id="about" className="section-title">
              About
            </h2>
            {profile.bio ? (
              <p className="mt-2 whitespace-pre-line text-[15px] leading-relaxed text-ink">{profile.bio}</p>
            ) : (
              <p className="mt-2 text-sm text-muted">
                Tell people what you&apos;re building and what you can help with.{" "}
                <Link href="/settings" className="link">
                  Add a bio
                </Link>
              </p>
            )}
          </section>
        )}

        {profile.mentor && (
          <section className="card p-5 sm:p-6" aria-labelledby="mentoring">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 id="mentoring" className="section-title">
                  Mentoring on Founda
                </h2>
                <p className="mt-0.5 text-sm text-muted">{profile.mentor.headline}</p>
              </div>
              {profile.mentor.reviewCount > 0 && (
                <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-ink">
                  <Star className="h-4 w-4 fill-current text-warning" aria-hidden />
                  {profile.mentor.ratingAvg.toFixed(1)}
                  <span className="font-normal text-muted">({profile.mentor.reviewCount})</span>
                </span>
              )}
            </div>
            {profile.mentor.expertise.length > 0 && (
              <ul className="mt-3 flex flex-wrap gap-1.5">
                {profile.mentor.expertise.map((e) => (
                  <li key={e} className="chip">
                    {e}
                  </li>
                ))}
              </ul>
            )}
            <Link href={`/mentors/${profile.slug}`} className="link mt-3 inline-block text-sm">
              See sessions and availability
            </Link>
          </section>
        )}

        <section aria-labelledby="activity" className="space-y-3">
          <div className="card flex items-baseline justify-between px-5 py-4 sm:px-6">
            <h2 id="activity" className="section-title">
              Activity
            </h2>
            <span className="text-xs text-muted">
              {plural(profile.counts.posts, "post")} · {plural(profile.counts.questions, "question")} · {plural(profile.counts.answers, "answer")}
            </span>
          </div>
          {items.length === 0 ? (
            <div className="card px-6 py-10 text-center text-sm text-muted">
              {profile.isMe ? "You haven't posted yet. Share what you're working on from the feed." : `${profile.name.split(" ")[0]} hasn't posted yet.`}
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
                <Link key={item.id} href={`/questions/${item.id}`} className="card block px-5 py-4 hover:border-line-strong">
                  <p className="text-xs text-muted">Asked a question · {shortAgo(item.createdAt)}</p>
                  <p className="mt-1 font-semibold text-ink">{item.title}</p>
                  <p className="mt-1 text-xs text-muted">
                    {item.answerCount} {item.answerCount === 1 ? "answer" : "answers"}
                  </p>
                </Link>
              ),
            )
          )}
        </section>
      </div>

      <aside className="hidden w-[300px] shrink-0 space-y-3 lg:block">
        <section className="card p-4" aria-labelledby="focus">
          <h2 id="focus" className="section-title">
            Focus hours
          </h2>
          <p className="mt-0.5 text-xs text-muted">Verified time in Live Workspace rooms.</p>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            <Stat label="This week" value={formatHours(profile.focus.weekSeconds)} />
            <Stat label="All time" value={formatHours(profile.focus.allTimeSeconds)} />
            <Stat label="Sessions" value={String(profile.focus.sessions)} />
          </dl>
          {profile.isMe && (
            <Link href="/workspace" className="btn-secondary btn-sm mt-3 w-full">
              Start a session
            </Link>
          )}
        </section>

        {profile.masterminds.length > 0 && (
          <section className="card p-4" aria-labelledby="groups">
            <h2 id="groups" className="section-title">
              Masterminds
            </h2>
            <ul className="mt-3 space-y-2.5">
              {profile.masterminds.map((g) => (
                <li key={g.slug}>
                  <Link href={`/groups/${g.slug}`} className="group flex items-center gap-2.5">
                    <Avatar name={g.title} color="#5B6B73" size={32} square />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-ink group-hover:underline">{g.title}</span>
                      <span className="block truncate text-xs text-muted">{g.industry}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </aside>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse rounded-md bg-surface-2 px-2 py-2.5">
      <dt className="text-[11px] text-muted">{label}</dt>
      <dd className="text-base font-semibold tabular-nums text-ink">{value}</dd>
    </div>
  );
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

function safeHost(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.hostname.replace(/^www\./, "") : null;
  } catch {
    return null;
  }
}
