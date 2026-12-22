import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, Circle, Clock, History, Lock, PlayCircle } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { UpgradeCallout } from "@/components/Tier";
import { BuyCourseButton } from "@/components/training/CourseActions";
import { AccessBadge, CourseCover, ProgressBar, kindLabel, levelLabel, minutes, reviewedLabel } from "@/components/training/CourseBits";
import { getCourse, type CourseDetailDTO } from "@/lib/data/courses";
import { Markdown } from "@/lib/markdown";
import { TIERS } from "@/lib/membership/tiers";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ checkout?: string | string[] }> };

export async function generateMetadata({ params }: Props) {
  const course = await getCourse((await params).slug);
  return { title: course?.title ?? "Course not found" };
}

export default async function CoursePage({ params, searchParams }: Props) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const course = await getCourse(slug);
  if (!course) notFound();
  const justBought = (Array.isArray(sp.checkout) ? sp.checkout[0] : sp.checkout) === "success";

  return (
    <div className="max-w-[1040px] space-y-4">
      <Link href="/training" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        All courses
      </Link>

      {justBought && course.access.hasAccess && (
        <div role="status" className="flex items-start gap-3 rounded-lg border border-line bg-success-soft px-4 py-3 text-sm text-ink">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
          <p>
            <span className="font-semibold">You&apos;re in.</span> Every lesson in {course.title} is now unlocked.
          </p>
        </div>
      )}
      {!course.isPublished && (
        <div className="rounded-lg border border-line bg-warning-soft px-4 py-3 text-sm text-ink">
          This course is a draft. Only staff can see it.{" "}
          <Link href={`/admin/courses/${course.slug}`} className="link">
            Edit course
          </Link>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <div className="space-y-4">
          <article className="card overflow-hidden">
            <CourseCover image={course.coverImage} kind={course.kind} level={course.level} className={`border-b border-line ${course.coverImage ? "aspect-[21/9]" : "h-32"}`} />
            <div className="p-5 sm:p-6">
              <p className="text-xs font-medium text-subtle">
                {kindLabel(course.kind)} · {levelLabel(course.level)} · {course.lessonCount} {course.lessonCount === 1 ? "lesson" : "lessons"}, {minutes(course.totalMinutes)}
              </p>
              <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-ink">{course.title}</h1>
              <p className="mt-2 text-[15px] text-muted">{course.summary}</p>
              {course.stale && (
                <p className="mt-3 flex items-start gap-1.5 text-sm text-subtle">
                  <History className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                  Last reviewed {reviewedLabel(course.lastReviewedAt)}. The tools covered here change often, so some screens or menus may look different now.
                </p>
              )}
              {course.description && <Markdown source={course.description} className="mt-5 !text-[15px]" />}
            </div>
          </article>

          <section aria-labelledby="lessons" className="card">
            <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
              <h2 id="lessons" className="section-title">
                Lessons
              </h2>
              {course.access.hasAccess && course.lessonCount > 0 && (
                <span className="text-xs text-muted">
                  {course.completedCount} of {course.lessonCount} done
                </span>
              )}
            </div>
            {course.lessons.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted">Lessons are on their way.</p>
            ) : (
              <ol className="divide-y divide-line">
                {course.lessons.map((l) => {
                  const body = (
                    <>
                      <span className="grid h-6 w-6 shrink-0 place-items-center" aria-hidden>
                        {l.completed ? (
                          <CheckCircle2 className="h-5 w-5 text-success" />
                        ) : l.readable ? (
                          <Circle className="h-5 w-5 text-subtle" />
                        ) : (
                          <Lock className="h-4 w-4 text-subtle" />
                        )}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className={`block text-sm font-medium ${l.readable ? "text-ink" : "text-muted"}`}>
                          <span className="text-subtle">{l.order}.</span> {l.title}
                        </span>
                        <span className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-subtle">
                          <span className="flex items-center gap-1">
                            <Clock className="h-3 w-3" aria-hidden />
                            {minutes(l.durationMin)}
                          </span>
                          {l.hasVideo && (
                            <span className="flex items-center gap-1">
                              <PlayCircle className="h-3 w-3" aria-hidden />
                              Video
                            </span>
                          )}
                        </span>
                      </span>
                      {l.isPreview && !course.access.hasAccess && <span className="chip shrink-0">Free preview</span>}
                      {l.completed && <span className="sr-only">Completed</span>}
                      {!l.readable && <span className="sr-only">Locked</span>}
                    </>
                  );
                  return (
                    <li key={l.order}>
                      {l.readable ? (
                        <Link href={`/training/${course.slug}/${l.order}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-surface-2">
                          {body}
                        </Link>
                      ) : (
                        <div className="flex items-center gap-3 px-5 py-3">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </section>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-4">
          <div className="card p-5" data-testid="course-action">
            <CourseAction course={course} />
          </div>
          <div className="card p-5">
            <h2 className="eyebrow">Taught by</h2>
            <Link href={`/people/${course.instructor.slug}`} className="mt-3 flex items-center gap-3 rounded-md">
              <Avatar name={course.instructor.name} image={course.instructor.image} color={course.instructor.color} size={44} />
              <span className="min-w-0">
                <span className="block font-semibold text-ink hover:underline">{course.instructor.name}</span>
                {course.instructor.headline && <span className="block line-clamp-2 text-sm text-muted">{course.instructor.headline}</span>}
              </span>
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

function CourseAction({ course }: { course: CourseDetailDTO }) {
  const { access } = course;
  const firstPreview = course.lessons.find((l) => l.isPreview);

  if (access.hasAccess) {
    const started = course.completedCount > 0;
    const next = course.nextLessonOrder;
    return (
      <div className="space-y-4">
        <AccessBadge access={access} />
        {course.lessonCount > 0 && (
          <div>
            <ProgressBar value={course.progress} />
            <p className="mt-1.5 text-xs text-muted">
              {course.completed ? "Course complete. Nice work." : started ? `${course.progress}% complete` : "Not started yet"}
            </p>
          </div>
        )}
        {next !== null && (
          <Link href={`/training/${course.slug}/${next}`} className="btn-primary w-full">
            {course.completed ? "Review the course" : started ? "Continue" : "Start course"}
          </Link>
        )}
      </div>
    );
  }

  const tierName = TIERS[access.minTier].name;
  return (
    <div className="space-y-4">
      {access.state === "buy" && access.priceLabel ? (
        <>
          <div>
            <p className="text-2xl font-semibold tracking-tight text-ink">{access.priceLabel}</p>
            <p className="mt-0.5 text-sm text-muted">One payment. Yours to keep, including future updates.</p>
          </div>
          <BuyCourseButton slug={course.slug} priceLabel={access.priceLabel} />
          <div className="border-t border-line pt-4">
            <UpgradeCallout compact needs={access.minTier} message={`Or get it with ${tierName}, along with every other member course.`} />
          </div>
        </>
      ) : (
        <UpgradeCallout needs={access.minTier} message={`${course.title} is included with ${tierName} and above.`} />
      )}
      {firstPreview && (
        <Link href={`/training/${course.slug}/${firstPreview.order}`} className="btn-ghost w-full">
          Try the free preview lesson
        </Link>
      )}
    </div>
  );
}
