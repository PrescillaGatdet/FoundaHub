import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { CourseForm, CoverUpload, LessonForm, LessonList, PublishControls } from "@/components/training/AdminCourseForms";
import { reviewedLabel } from "@/components/training/CourseBits";
import { TIER_OPTIONS, getCourseForEditing } from "@/lib/data/courses";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  const course = await getCourseForEditing((await params).slug);
  return { title: course ? `${course.title} · Admin` : "Course not found" };
}

export default async function AdminCourseEditor({ params }: Props) {
  const course = await getCourseForEditing((await params).slug);
  if (!course) notFound();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/courses" className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden />
          All courses
        </Link>
        <Link href={`/training/${course.slug}`} className="btn-quiet btn-sm">
          View as a member
          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>

      <section className="card p-5" aria-labelledby="course-status">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="course-status" className="text-lg font-semibold tracking-tight text-ink">
              {course.title}
            </h2>
            <p className="mt-0.5 text-sm text-muted">
              {course.isPublished ? "Published. Members can see it in Training." : "Draft. Only staff can see it."} Last reviewed {reviewedLabel(course.lastReviewedAt)}
              {course.stale ? ", so members see a note that details may have changed." : "."}
            </p>
          </div>
          <PublishControls slug={course.slug} isPublished={course.isPublished} lessonCount={course.lessons.length} />
        </div>
      </section>

      <section className="card p-5" aria-labelledby="details">
        <h2 id="details" className="section-title mb-4">
          Details
        </h2>
        <div className="space-y-5">
          <CoverUpload slug={course.slug} image={course.coverImage} />
          <CourseForm
            tiers={TIER_OPTIONS}
            values={{
              slug: course.slug,
              title: course.title,
              summary: course.summary,
              description: course.description,
              kind: course.kind,
              level: course.level,
              minTier: course.minTier,
              priceCents: course.priceCents,
              currency: course.currency,
              instructorSlug: course.instructorSlug,
            }}
          />
        </div>
      </section>

      <section className="card" aria-labelledby="lessons">
        <div className="border-b border-line px-5 py-4">
          <h2 id="lessons" className="section-title">
            Lessons
          </h2>
          <p className="mt-0.5 text-xs text-muted">Lesson numbers are part of each lesson&apos;s link, so moving or deleting one changes the links after it.</p>
        </div>
        <LessonList slug={course.slug} lessons={course.lessons} />
        <div className="border-t border-line p-5">
          <h3 className="mb-3 text-sm font-semibold text-ink">Add a lesson</h3>
          <LessonForm slug={course.slug} />
        </div>
      </section>
    </div>
  );
}
