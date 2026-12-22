"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { Forbidden } from "@/lib/data/auth";
import { startCourseCheckout } from "@/lib/data/billing";
import { UploadRejected } from "@/lib/data/uploads";
import {
  addLesson,
  createCourse,
  deleteLesson,
  markCourseReviewed,
  moveLesson,
  setCourseCover,
  setCoursePublished,
  setLessonComplete,
  updateCourse,
  updateLesson,
} from "@/lib/data/courses";

export type FormState = { error?: string; ok?: number } | undefined;

function failure(e: unknown): { error: string } {
  if (e instanceof ZodError) return { error: e.issues[0]?.message ?? "Check the form and try again." };
  if (e instanceof Forbidden || e instanceof UploadRejected) return { error: e.message };
  throw e;
}

const str = (form: FormData, key: string) => {
  const v = form.get(key);
  return typeof v === "string" ? v : undefined;
};

function refreshTraining(slug?: string) {
  revalidatePath("/training", "layout");
  revalidatePath("/admin/courses", "layout");
  if (slug) revalidatePath(`/training/${slug}`, "layout");
}

// ---------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------

/** Buy a course once. Redirects to Stripe Checkout (or straight back, enrolled, in preview mode). */
export async function buyCourseAction(_: FormState, form: FormData): Promise<FormState> {
  let url: string;
  try {
    ({ url } = await startCourseCheckout(str(form, "slug") ?? ""));
  } catch (e) {
    if (e instanceof Forbidden) return { error: e.message };
    if (e instanceof Error && e.message === "That course isn't available.") return { error: e.message };
    throw e;
  }
  refreshTraining(str(form, "slug"));
  redirect(url);
}

export async function setLessonCompleteAction(slug: string, order: number, done: boolean) {
  try {
    const res = await setLessonComplete({ slug, order, done });
    refreshTraining(slug);
    return { ok: true as const, ...res };
  } catch (e) {
    return { ok: false as const, ...failure(e) };
  }
}

// ---------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------

const courseFields = (form: FormData) => ({
  title: str(form, "title"),
  summary: str(form, "summary"),
  description: str(form, "description") ?? "",
  kind: str(form, "kind"),
  level: str(form, "level"),
  minTier: str(form, "minTier"),
  price: str(form, "price") ?? "",
  currency: str(form, "currency") ?? "usd",
  instructor: str(form, "instructor") ?? "",
});

export async function createCourseAction(_: FormState, form: FormData): Promise<FormState> {
  let slug: string;
  try {
    slug = await createCourse(courseFields(form));
  } catch (e) {
    return failure(e);
  }
  refreshTraining();
  redirect(`/admin/courses/${slug}`);
}

export async function updateCourseAction(_: FormState, form: FormData): Promise<FormState> {
  const slug = str(form, "slug") ?? "";
  try {
    await updateCourse(slug, courseFields(form));
  } catch (e) {
    return failure(e);
  }
  refreshTraining(slug);
  return { ok: Date.now() };
}

export async function setCoursePublishedAction(slug: string, isPublished: boolean) {
  try {
    await setCoursePublished(slug, isPublished);
  } catch (e) {
    return failure(e);
  }
  refreshTraining(slug);
  return {};
}

export async function markCourseReviewedAction(slug: string) {
  try {
    await markCourseReviewed(slug);
  } catch (e) {
    return failure(e);
  }
  refreshTraining(slug);
  return {};
}

export async function setCourseCoverAction(slug: string, uploadId: string | null) {
  try {
    const res = await setCourseCover(slug, uploadId);
    refreshTraining(slug);
    return { ok: true as const, ...res };
  } catch (e) {
    return { ok: false as const, ...failure(e) };
  }
}

const lessonFields = (form: FormData) => ({
  title: str(form, "title"),
  body: str(form, "body") ?? "",
  videoUrl: str(form, "videoUrl") ?? "",
  videoUploadId: str(form, "videoUploadId") ?? "",
  durationMin: str(form, "durationMin"),
  isPreview: form.get("isPreview") === "on",
});

export async function saveLessonAction(_: FormState, form: FormData): Promise<FormState> {
  const slug = str(form, "slug") ?? "";
  const lessonId = str(form, "lessonId");
  try {
    if (lessonId) await updateLesson(slug, lessonId, lessonFields(form));
    else await addLesson(slug, lessonFields(form));
  } catch (e) {
    return failure(e);
  }
  refreshTraining(slug);
  return { ok: Date.now() };
}

export async function moveLessonAction(slug: string, lessonId: string, direction: "up" | "down") {
  try {
    await moveLesson(slug, lessonId, direction);
  } catch (e) {
    return failure(e);
  }
  refreshTraining(slug);
  return {};
}

export async function deleteLessonAction(slug: string, lessonId: string) {
  try {
    await deleteLesson(slug, lessonId);
  } catch (e) {
    return failure(e);
  }
  refreshTraining(slug);
  return {};
}
