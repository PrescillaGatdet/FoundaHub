import Link from "next/link";
import { TierBadge } from "@/components/Tier";
import { CourseForm } from "@/components/training/AdminCourseForms";
import { kindLabel, levelLabel, reviewedLabel } from "@/components/training/CourseBits";
import { TIER_OPTIONS, listAllCourses } from "@/lib/data/courses";

export const dynamic = "force-dynamic";
export const metadata = { title: "Courses · Admin" };

export default async function AdminCoursesPage() {
  const courses = await listAllCourses();

  return (
    <div className="space-y-6">
      <section aria-labelledby="all-courses" className="card">
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 id="all-courses" className="section-title">
            Courses
          </h2>
          <span className="text-xs text-muted">
            {courses.filter((c) => c.isPublished).length} published · {courses.filter((c) => !c.isPublished).length} drafts
          </span>
        </div>
        {courses.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted">No courses yet. Create the first one below.</p>
        ) : (
          <ul className="divide-y divide-line" data-testid="admin-course-list">
            {courses.map((c) => (
              <li key={c.slug}>
                <Link href={`/admin/courses/${c.slug}`} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-5 py-3.5 transition-colors hover:bg-surface-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-ink">{c.title}</p>
                    <p className="mt-0.5 text-xs text-subtle">
                      {kindLabel(c.kind)} · {levelLabel(c.level)} · {c.lessonCount} {c.lessonCount === 1 ? "lesson" : "lessons"} · {c.enrollmentCount} enrolled
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {c.minTier === "free" ? <span className="chip">Free</span> : <TierBadge tier={c.minTier} />}
                    {c.priceLabel && <span className="chip">{c.priceLabel}</span>}
                    {c.stale && <span className="chip">Reviewed {reviewedLabel(c.lastReviewedAt)}</span>}
                    {c.isPublished ? (
                      <span className="inline-flex h-6 items-center rounded-md bg-success-soft px-2 text-xs font-semibold text-success">Published</span>
                    ) : (
                      <span className="inline-flex h-6 items-center rounded-md bg-warning-soft px-2 text-xs font-semibold text-warning">Draft</span>
                    )}
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="new-course" className="card p-5">
        <h2 id="new-course" className="section-title">
          New course
        </h2>
        <p className="mb-4 mt-1 text-sm text-muted">It starts as a draft. Add lessons and a cover, then publish when it&apos;s ready.</p>
        <CourseForm tiers={TIER_OPTIONS} />
      </section>
    </div>
  );
}
