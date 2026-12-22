"use client";

import { useActionState, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, ImagePlus, Pencil, Trash2, Upload, X } from "lucide-react";
import {
  createCourseAction,
  deleteLessonAction,
  markCourseReviewedAction,
  moveLessonAction,
  saveLessonAction,
  setCourseCoverAction,
  setCoursePublishedAction,
  updateCourseAction,
  type FormState,
} from "@/app/training-actions";
import { uploadFile, UploadError } from "@/components/uploads/upload";
import { UPLOAD_RULES, formatBytes } from "@/lib/uploads/rules";

type Option = readonly [value: string, label: string];

export type CourseFormValues = {
  slug: string;
  title: string;
  summary: string;
  description: string;
  kind: string;
  level: string;
  minTier: string;
  priceCents: number;
  currency: string;
  instructorSlug: string;
};

const KINDS: Option[] = [
  ["tool_training", "Tool training"],
  ["program", "Program"],
];
const LEVELS: Option[] = [
  ["beginner", "Beginner"],
  ["intermediate", "Intermediate"],
  ["advanced", "Advanced"],
];
const CURRENCIES: Option[] = [
  ["usd", "USD"],
  ["cad", "CAD"],
];

function Field({ label, hint, htmlFor, children }: { label: string; hint?: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="label" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-subtle">{hint}</p>}
    </div>
  );
}

function Select({ name, label, options, value }: { name: string; label: string; options: readonly Option[]; value: string }) {
  return (
    <Field label={label} htmlFor={`f-${name}`}>
      <select id={`f-${name}`} name={name} defaultValue={value} className="input">
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </Field>
  );
}

function Status({ state, saved = "Saved" }: { state: { error?: string; ok?: number } | undefined; saved?: string }) {
  if (state?.error)
    return (
      <p role="alert" className="text-sm text-danger">
        {state.error}
      </p>
    );
  if (state?.ok)
    return (
      <p role="status" className="text-sm text-success">
        {saved}
      </p>
    );
  return null;
}

/** Create (no values) or edit a course's details. */
export function CourseForm({ values, tiers }: { values?: CourseFormValues; tiers: readonly Option[] }) {
  const [state, action, pending] = useActionState(values ? updateCourseAction : createCourseAction, undefined);
  const [minTier, setMinTier] = useState(values?.minTier ?? "free");

  return (
    <form action={action} className="space-y-4" data-testid={values ? "course-edit-form" : "course-create-form"}>
      {values && <input type="hidden" name="slug" value={values.slug} />}
      <Field label="Title" htmlFor="f-title">
        <input id="f-title" name="title" required maxLength={120} defaultValue={values?.title} className="input" placeholder="Pricing your first product" />
      </Field>
      <Field label="Summary" hint="One sentence for the catalogue card." htmlFor="f-summary">
        <input id="f-summary" name="summary" required maxLength={240} defaultValue={values?.summary} className="input" placeholder="Set a first price you can defend, and know when to raise it." />
      </Field>
      <Field label="Description" hint="Markdown: ## headings, - lists, **bold**, [links](https://…)." htmlFor="f-description">
        <textarea id="f-description" name="description" rows={values ? 8 : 4} maxLength={20000} defaultValue={values?.description} className="input font-mono text-[13px]" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select name="kind" label="Kind" options={KINDS} value={values?.kind ?? "tool_training"} />
        <Select name="level" label="Level" options={LEVELS} value={values?.level ?? "beginner"} />
        <Field label="Included with" htmlFor="f-minTier">
          <select id="f-minTier" name="minTier" value={minTier} onChange={(e) => setMinTier(e.target.value)} className="input">
            {tiers.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Instructor" hint="Their profile handle. Leave empty for you." htmlFor="f-instructor">
          <input id="f-instructor" name="instructor" maxLength={80} defaultValue={values?.instructorSlug} className="input" placeholder="sam-whitfield" />
        </Field>
      </div>
      {minTier !== "free" && (
        <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
          <Field label="Price to buy separately" hint="In dollars. 0 means it's only available with the plan." htmlFor="f-price">
            <input
              id="f-price"
              name="price"
              inputMode="decimal"
              defaultValue={values ? (values.priceCents / 100).toString() : "0"}
              className="input"
              placeholder="49"
            />
          </Field>
          <Select name="currency" label="Currency" options={CURRENCIES} value={values?.currency ?? "usd"} />
        </div>
      )}
      <div className="flex items-center gap-3">
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? "Saving…" : values ? "Save course" : "Create draft"}
        </button>
        <Status state={state} />
      </div>
    </form>
  );
}

export function PublishControls({ slug, isPublished, lessonCount }: { slug: string; isPublished: boolean; lessonCount: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const run = (fn: () => Promise<{ error?: string }>) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (res.error) setError(res.error);
      router.refresh();
    });

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className={isPublished ? "btn-ghost btn-sm" : "btn-primary btn-sm"}
        disabled={pending || (!isPublished && lessonCount === 0)}
        title={!isPublished && lessonCount === 0 ? "Add a lesson first" : undefined}
        onClick={() => run(() => setCoursePublishedAction(slug, !isPublished))}
      >
        {isPublished ? "Unpublish" : "Publish"}
      </button>
      <button type="button" className="btn-ghost btn-sm" disabled={pending} onClick={() => run(() => markCourseReviewedAction(slug))}>
        Mark as reviewed today
      </button>
      {error && (
        <p role="alert" className="basis-full text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

export function CoverUpload({ slug, image }: { slug: string; image: string | null }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [url, setUrl] = useState(image);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function change(file: File | null) {
    setError(null);
    setProgress(0);
    try {
      const uploadId = file ? (await uploadFile(file, "cover", setProgress)).uploadId : null;
      const res = await setCourseCoverAction(slug, uploadId);
      if (!res.ok) throw new UploadError(res.error);
      setUrl(res.url);
      router.refresh();
    } catch (e) {
      setError(e instanceof UploadError ? e.message : "That didn't work. Please try again.");
    } finally {
      setProgress(null);
    }
  }

  return (
    <div>
      <div className="relative aspect-[21/9] max-w-lg overflow-hidden rounded-lg border border-line bg-surface-3">
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element -- staff upload
          <img src={url} alt="Course cover" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1.5 text-subtle">
            <ImagePlus className="h-6 w-6" strokeWidth={1.5} aria-hidden />
            <span className="text-xs">No cover yet. Courses without one get a plain placeholder.</span>
          </div>
        )}
        <div className="absolute bottom-2 right-2 flex gap-2">
          <button type="button" className="btn-ghost btn-sm" disabled={progress !== null} onClick={() => input.current?.click()}>
            <Upload className="h-3.5 w-3.5" aria-hidden />
            {progress !== null ? `Uploading… ${Math.round(progress * 100)}%` : url ? "Change cover" : "Upload cover"}
          </button>
          {url && (
            <button type="button" className="btn-ghost btn-sm" disabled={progress !== null} onClick={() => change(null)}>
              Remove
            </button>
          )}
        </div>
      </div>
      <p className="mt-1.5 text-xs text-subtle">JPG, PNG or WebP, up to {formatBytes(UPLOAD_RULES.cover.maxBytes)}. Wide images work best.</p>
      {error && (
        <p role="alert" className="mt-1 text-sm text-danger">
          {error}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept={Object.keys(UPLOAD_RULES.cover.types).join(",")}
        className="hidden"
        aria-label="Choose a cover image"
        onChange={(e) => {
          const f = e.target.files?.[0] ?? null;
          e.target.value = "";
          if (f) void change(f);
        }}
      />
    </div>
  );
}

export type AdminLesson = { id: string; order: number; title: string; body: string; videoUrl: string | null; durationMin: number; isPreview: boolean };

/** Add (no lesson) or edit one lesson. */
export function LessonForm({ slug, lesson, onDone }: { slug: string; lesson?: AdminLesson; onDone?: () => void }) {
  const form = useRef<HTMLFormElement>(null);
  const [video, setVideo] = useState<{ uploadId: string; name: string } | null>(null);
  const [videoUrl, setVideoUrl] = useState(lesson?.videoUrl ?? "");
  const [progress, setProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [state, action, pending] = useActionState(async (prev: FormState, data: FormData) => {
    const res = await saveLessonAction(prev, data);
    if (res?.ok) {
      if (!lesson) {
        form.current?.reset();
        setVideo(null);
        setVideoUrl("");
      }
      onDone?.();
    }
    return res;
  }, undefined);

  async function pickVideo(file: File) {
    setUploadError(null);
    setProgress(0);
    try {
      const { uploadId } = await uploadFile(file, "post_video", setProgress);
      setVideo({ uploadId, name: file.name });
    } catch (e) {
      setUploadError(e instanceof UploadError ? e.message : "The upload didn't work. Please try again.");
    } finally {
      setProgress(null);
    }
  }

  const id = lesson?.id ?? "new";
  return (
    <form ref={form} action={action} className="space-y-4" data-testid={lesson ? "lesson-edit-form" : "lesson-add-form"}>
      <input type="hidden" name="slug" value={slug} />
      {lesson && <input type="hidden" name="lessonId" value={lesson.id} />}
      <input type="hidden" name="videoUploadId" value={video?.uploadId ?? ""} />
      <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
        <Field label="Lesson title" htmlFor={`l-title-${id}`}>
          <input id={`l-title-${id}`} name="title" required maxLength={140} defaultValue={lesson?.title} className="input" />
        </Field>
        <Field label="Minutes" htmlFor={`l-min-${id}`}>
          <input id={`l-min-${id}`} name="durationMin" type="number" min={1} max={600} required defaultValue={lesson?.durationMin ?? 10} className="input" />
        </Field>
      </div>
      <Field label="Lesson text" hint="Markdown. Keep paragraphs short; lists and headings help people skim." htmlFor={`l-body-${id}`}>
        <textarea id={`l-body-${id}`} name="body" rows={10} maxLength={50000} defaultValue={lesson?.body} className="input font-mono text-[13px]" />
      </Field>
      <div>
        <Field label="Video (optional)" hint="A YouTube, Vimeo or Loom link, or upload a video file up to 10 minutes." htmlFor={`l-video-${id}`}>
          {video ? (
            <div className="flex h-10 items-center justify-between gap-2 rounded-md border border-line-strong bg-surface-2 px-3 text-sm text-ink">
              <span className="truncate">Uploaded: {video.name}</span>
              <button type="button" className="text-muted hover:text-ink" onClick={() => setVideo(null)} aria-label="Remove uploaded video">
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                id={`l-video-${id}`}
                name="videoUrl"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                maxLength={500}
                className="input"
                placeholder="https://www.youtube.com/watch?v=…"
              />
              <button type="button" className="btn-ghost shrink-0" disabled={progress !== null} onClick={() => fileInput.current?.click()}>
                <Upload className="h-4 w-4" aria-hidden />
                {progress !== null ? `${Math.round(progress * 100)}%` : "Upload"}
              </button>
            </div>
          )}
        </Field>
        {uploadError && (
          <p role="alert" className="mt-1 text-sm text-danger">
            {uploadError}
          </p>
        )}
        <input
          ref={fileInput}
          type="file"
          accept={Object.keys(UPLOAD_RULES.post_video.types).join(",")}
          className="hidden"
          aria-label="Choose a lesson video"
          onChange={(e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void pickVideo(f);
          }}
        />
      </div>
      <label className="flex items-center gap-2.5 text-sm text-ink">
        <input type="checkbox" name="isPreview" defaultChecked={lesson?.isPreview ?? false} className="h-4 w-4 accent-[var(--brand)]" />
        Free preview: any signed-in member can read this lesson
      </label>
      <div className="flex items-center gap-3">
        <button type="submit" className="btn-primary btn-sm" disabled={pending || progress !== null}>
          {pending ? "Saving…" : lesson ? "Save lesson" : "Add lesson"}
        </button>
        {lesson && onDone && (
          <button type="button" className="btn-quiet btn-sm" onClick={onDone}>
            Cancel
          </button>
        )}
        <Status state={state} saved={lesson ? "Saved" : "Lesson added"} />
      </div>
    </form>
  );
}

export function LessonList({ slug, lessons }: { slug: string; lessons: AdminLesson[] }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const run = (fn: () => Promise<{ error?: string }>) =>
    start(async () => {
      setError(null);
      const res = await fn();
      if (res.error) setError(res.error);
      router.refresh();
    });

  if (lessons.length === 0) return <p className="px-5 py-6 text-sm text-muted">No lessons yet. Add the first one below.</p>;

  return (
    <div>
      {error && (
        <p role="alert" className="px-5 pt-3 text-sm text-danger">
          {error}
        </p>
      )}
      <ol className="divide-y divide-line" data-testid="admin-lessons">
        {lessons.map((l, i) => (
          <li key={l.id} className="px-5 py-3">
            {editing === l.id ? (
              <LessonForm slug={slug} lesson={l} onDone={() => setEditing(null)} />
            ) : (
              <div className="flex items-center gap-3">
                <span className="w-6 shrink-0 text-sm text-subtle">{l.order}.</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-ink">{l.title}</p>
                  <p className="mt-0.5 text-xs text-subtle">
                    {[`${l.durationMin} min`, l.videoUrl ? "Video" : null, l.isPreview ? "Free preview" : null, l.body ? null : "No text yet"].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <IconButton label={`Move ${l.title} up`} disabled={pending || i === 0} onClick={() => run(() => moveLessonAction(slug, l.id, "up"))}>
                    <ArrowUp className="h-4 w-4" aria-hidden />
                  </IconButton>
                  <IconButton label={`Move ${l.title} down`} disabled={pending || i === lessons.length - 1} onClick={() => run(() => moveLessonAction(slug, l.id, "down"))}>
                    <ArrowDown className="h-4 w-4" aria-hidden />
                  </IconButton>
                  <IconButton label={`Edit ${l.title}`} disabled={pending} onClick={() => setEditing(l.id)}>
                    <Pencil className="h-4 w-4" aria-hidden />
                  </IconButton>
                  <IconButton
                    label={`Delete ${l.title}`}
                    disabled={pending}
                    onClick={() => {
                      if (window.confirm(`Delete "${l.title}"? Members' progress on this lesson is removed too.`)) run(() => deleteLessonAction(slug, l.id));
                    }}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </IconButton>
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="grid h-8 w-8 place-items-center rounded-md text-muted transition-colors hover:bg-surface-3 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}
