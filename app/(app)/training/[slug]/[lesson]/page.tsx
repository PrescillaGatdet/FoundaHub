import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CheckCircle2, Circle, Clock, Lock } from "lucide-react";
import { UpgradeCallout } from "@/components/Tier";
import { BuyCourseButton, LessonCompleteToggle, LessonVideo } from "@/components/training/CourseActions";
import { minutes } from "@/components/training/CourseBits";
import { getLesson, type LessonDTO } from "@/lib/data/courses";
import { Markdown } from "@/lib/markdown";
import { TIERS } from "@/lib/membership/tiers";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string; lesson: string }> };

const orderOf = (s: string) => (/^\d{1,4}$/.test(s) ? Number(s) : NaN);

export async function generateMetadata({ params }: Props) {
  const { slug, lesson } = await params;
  const l = await getLesson(slug, orderOf(lesson));
  return { title: l ? `${l.title} · ${l.course.title}` : "Lesson not found" };
}

export default async function LessonPage({ params }: Props) {
  const { slug, lesson: raw } = await params;
  const lesson = await getLesson(slug, orderOf(raw));
  if (!lesson) notFound();
  const base = `/training/${lesson.course.slug}`;
  const doneCount = lesson.lessons.filter((l) => l.completed).length;

  return (
    <div className="max-w-[1120px] space-y-4">
      <Link href={base} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {lesson.course.title}
      </Link>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_280px] xl:items-start">
        <article className="min-w-0 space-y-5">
          {lesson.content?.video && <LessonVideo video={lesson.content.video} title={lesson.title} />}

          <header>
            <p className="text-xs font-medium text-subtle">
              Lesson {lesson.order} of {lesson.lessons.length} · {minutes(lesson.durationMin)}
              {lesson.isPreview && !lesson.course.access.hasAccess && " · Free preview"}
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">{lesson.title}</h1>
          </header>

          {lesson.content ? (
            <div className="card p-5 sm:p-7">
              {lesson.content.body ? <Markdown source={lesson.content.body} /> : <p className="text-sm text-muted">This lesson is video only.</p>}
            </div>
          ) : (
            <LockedLesson lesson={lesson} />
          )}

          {lesson.content && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              {lesson.canTrack ? (
                <LessonCompleteToggle
                  key={`${lesson.order}-${lesson.completed}`}
                  slug={lesson.course.slug}
                  order={lesson.order}
                  initial={lesson.completed}
                  nextHref={lesson.next ? `${base}/${lesson.next.order}` : null}
                />
              ) : (
                <p className="text-sm text-muted">
                  You&apos;re reading a free preview.{" "}
                  <Link href={base} className="link">
                    Unlock the course
                  </Link>{" "}
                  to track your progress.
                </p>
              )}
            </div>
          )}

          <nav aria-label="Lessons" className="grid gap-3 sm:grid-cols-2">
            {lesson.prev ? (
              <Link href={`${base}/${lesson.prev.order}`} className="card flex items-center gap-3 p-4 transition-colors hover:border-line-strong">
                <ArrowLeft className="h-4 w-4 shrink-0 text-subtle" aria-hidden />
                <span className="min-w-0">
                  <span className="block text-xs text-subtle">Previous</span>
                  <span className="block truncate text-sm font-semibold text-ink">{lesson.prev.title}</span>
                </span>
              </Link>
            ) : (
              <span className="hidden sm:block" />
            )}
            {lesson.next ? (
              <Link href={`${base}/${lesson.next.order}`} className="card flex items-center justify-end gap-3 p-4 text-right transition-colors hover:border-line-strong">
                <span className="min-w-0">
                  <span className="block text-xs text-subtle">Next</span>
                  <span className="block truncate text-sm font-semibold text-ink">{lesson.next.title}</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-subtle" aria-hidden />
              </Link>
            ) : (
              <Link href={base} className="card flex items-center justify-end gap-3 p-4 text-right transition-colors hover:border-line-strong">
                <span className="min-w-0">
                  <span className="block text-xs text-subtle">Finished</span>
                  <span className="block truncate text-sm font-semibold text-ink">Back to the course</span>
                </span>
                <ArrowRight className="h-4 w-4 shrink-0 text-subtle" aria-hidden />
              </Link>
            )}
          </nav>
        </article>

        <aside className="card hidden xl:sticky xl:top-4 xl:block" aria-label="Course lessons">
          <div className="border-b border-line px-4 py-3">
            <p className="text-sm font-semibold text-ink">Lessons</p>
            {lesson.canTrack && (
              <p className="mt-0.5 text-xs text-muted">
                {doneCount} of {lesson.lessons.length} done
              </p>
            )}
          </div>
          <ol className="max-h-[70vh] overflow-y-auto py-1.5">
            {lesson.lessons.map((l) => {
              const current = l.order === lesson.order;
              const icon = l.completed ? (
                <CheckCircle2 className="h-4 w-4 text-success" aria-hidden />
              ) : l.readable ? (
                <Circle className="h-4 w-4 text-subtle" aria-hidden />
              ) : (
                <Lock className="h-3.5 w-3.5 text-subtle" aria-hidden />
              );
              const row = (
                <>
                  <span className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center">{icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className={`block text-[13px] leading-snug ${current ? "font-semibold text-ink" : l.readable ? "text-ink" : "text-muted"}`}>{l.title}</span>
                    <span className="mt-0.5 flex items-center gap-1 text-[11px] text-subtle">
                      <Clock className="h-3 w-3" aria-hidden />
                      {minutes(l.durationMin)}
                    </span>
                  </span>
                </>
              );
              return (
                <li key={l.order}>
                  {l.readable ? (
                    <Link
                      href={`${base}/${l.order}`}
                      aria-current={current ? "page" : undefined}
                      className={`mx-1.5 flex items-start gap-2.5 rounded-md px-2.5 py-2 ${current ? "bg-surface-3" : "hover:bg-surface-2"}`}
                    >
                      {row}
                    </Link>
                  ) : (
                    <div className="mx-1.5 flex items-start gap-2.5 px-2.5 py-2">{row}</div>
                  )}
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </div>
  );
}

function LockedLesson({ lesson }: { lesson: LessonDTO }) {
  const { access } = lesson.course;
  const tierName = TIERS[access.minTier].name;
  return (
    <div className="card px-6 py-10 text-center" data-testid="lesson-locked">
      <span className="mx-auto grid h-11 w-11 place-items-center rounded-lg bg-surface-3 text-subtle">
        <Lock className="h-5 w-5" aria-hidden />
      </span>
      <h2 className="mt-4 font-semibold text-ink">This lesson is part of the full course</h2>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-muted">
        {access.state === "buy"
          ? `Buy ${lesson.course.title} once for ${access.priceLabel}, or get it with ${tierName} along with every other member course.`
          : `${lesson.course.title} is included with ${tierName} and above.`}
      </p>
      <div className="mx-auto mt-5 max-w-xs space-y-3 text-left">
        {access.state === "buy" && access.priceLabel ? (
          <>
            <BuyCourseButton slug={lesson.course.slug} priceLabel={access.priceLabel} />
            <UpgradeCallout compact needs={access.minTier} />
          </>
        ) : (
          <UpgradeCallout needs={access.minTier} />
        )}
      </div>
    </div>
  );
}
