import Link from "next/link";
import { Clock, History } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { AccessBadge, CourseCover, ProgressBar, kindLabel, levelLabel, minutes, reviewedLabel } from "@/components/training/CourseBits";
import { COURSE_KINDS, COURSE_LEVELS, getMyCourses, listCourses, type CourseCardDTO, type CourseKind, type CourseLevel } from "@/lib/data/courses";

export const dynamic = "force-dynamic";
export const metadata = { title: "Training & Courses" };

type Params = { kind?: string | string[]; level?: string | string[] };

const KIND_TABS: [CourseKind | "", string][] = [
  ["", "All"],
  ["tool_training", "Tool training"],
  ["program", "Programs"],
];

export default async function TrainingPage({ searchParams }: { searchParams: Promise<Params> }) {
  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const kind = (COURSE_KINDS as readonly string[]).includes(one(raw.kind)) ? (one(raw.kind) as CourseKind) : "";
  const level = (COURSE_LEVELS as readonly string[]).includes(one(raw.level)) ? (one(raw.level) as CourseLevel) : "";

  const [courses, mine] = await Promise.all([listCourses({ kind: kind || undefined, level: level || undefined }), getMyCourses()]);

  const href = (over: Partial<Record<"kind" | "level", string>>) => {
    const p = new URLSearchParams({ ...(kind && { kind }), ...(level && { level }), ...over });
    for (const [k, v] of [...p.entries()]) if (!v) p.delete(k);
    const s = p.toString();
    return s ? `/training?${s}` : "/training";
  };

  return (
    <div className="max-w-[960px] space-y-6">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Training &amp; Courses</h1>
        <p className="mt-1 text-sm text-muted">
          Short, practical courses on the tools founders use every day, and longer programs for getting to your first customers.
        </p>
      </header>

      {mine.length > 0 && (
        <section aria-labelledby="continue">
          <h2 id="continue" className="section-title mb-3">
            Continue learning
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {mine.slice(0, 4).map((c) => (
              <li key={c.slug}>
                <Link href={`/training/${c.slug}`} className="card flex items-center gap-4 p-4 transition-colors hover:border-line-strong">
                  <CourseCover image={c.coverImage} kind={c.kind} level={c.level} compact className="h-14 w-20 shrink-0 rounded-md" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{c.title}</p>
                    <div className="mt-2">
                      <ProgressBar value={c.progress ?? 0} label={`${c.title} progress`} />
                    </div>
                    <p className="mt-1.5 text-xs text-muted">{c.progress}% complete</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="catalogue" className="space-y-4">
        <h2 id="catalogue" className="sr-only">
          All courses
        </h2>
        <div className="card flex flex-wrap items-center gap-x-6 gap-y-2 p-3">
          <nav aria-label="Kind" className="flex gap-1">
            {KIND_TABS.map(([k, label]) => (
              <Link
                key={label}
                href={href({ kind: k })}
                aria-current={k === kind ? "page" : undefined}
                className={`h-8 rounded-md px-3 text-sm font-semibold leading-8 ${k === kind ? "bg-ink text-surface" : "text-muted hover:bg-surface-3 hover:text-ink"}`}
              >
                {label}
              </Link>
            ))}
          </nav>
          <nav aria-label="Level" className="flex flex-wrap gap-1.5">
            <Link href={href({ level: "" })} aria-current={!level ? "true" : undefined} className={`chip h-7 px-2.5 ${!level ? "bg-brand-soft text-brand-text" : "hover:text-ink"}`}>
              Any level
            </Link>
            {COURSE_LEVELS.map((l) => (
              <Link
                key={l}
                href={href({ level: l })}
                aria-current={l === level ? "true" : undefined}
                className={`chip h-7 px-2.5 ${l === level ? "bg-brand-soft text-brand-text" : "hover:text-ink"}`}
              >
                {levelLabel(l)}
              </Link>
            ))}
          </nav>
          <span className="ml-auto text-xs text-muted">
            {courses.length} {courses.length === 1 ? "course" : "courses"}
          </span>
        </div>

        {courses.length === 0 ? (
          <div className="card px-6 py-12 text-center">
            <p className="font-semibold text-ink">No courses match those filters</p>
            <p className="mt-1 text-sm text-muted">
              Try another level, or{" "}
              <Link href="/training" className="link">
                see every course
              </Link>
              .
            </p>
          </div>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {courses.map((c) => (
              <CourseCard key={c.slug} course={c} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function CourseCard({ course: c }: { course: CourseCardDTO }) {
  return (
    <li className="card flex flex-col overflow-hidden" data-course={c.slug}>
      <Link href={`/training/${c.slug}`} tabIndex={-1} aria-hidden className="block border-b border-line">
        <CourseCover image={c.coverImage} kind={c.kind} level={c.level} className="aspect-[16/9]" />
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs font-medium text-subtle">
          {kindLabel(c.kind)} · {levelLabel(c.level)}
        </p>
        <h3 className="mt-1 font-semibold leading-snug text-ink">
          <Link href={`/training/${c.slug}`} className="hover:underline">
            {c.title}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-3 text-sm text-muted">{c.summary}</p>

        <div className="mt-3 flex items-center gap-2 text-xs text-muted">
          <Avatar name={c.instructor.name} image={c.instructor.image} color={c.instructor.color} size={20} />
          <span className="truncate">{c.instructor.name}</span>
          <span aria-hidden>·</span>
          <span className="flex shrink-0 items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-subtle" aria-hidden />
            {c.lessonCount} {c.lessonCount === 1 ? "lesson" : "lessons"}, {minutes(c.totalMinutes)}
          </span>
        </div>

        {c.stale && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-subtle">
            <History className="h-3.5 w-3.5" aria-hidden />
            Last reviewed {reviewedLabel(c.lastReviewedAt)}. Some tool details may have changed.
          </p>
        )}

        <div className="mt-auto pt-4">
          {c.progress !== null && c.access.hasAccess ? (
            <div>
              <ProgressBar value={c.progress} label={`${c.title} progress`} />
              <p className="mt-1.5 text-xs text-muted">{c.completed ? "Completed" : `${c.progress}% complete`}</p>
            </div>
          ) : (
            <AccessBadge access={c.access} />
          )}
        </div>
      </div>
    </li>
  );
}
