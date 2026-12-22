"use client";

import { useActionState, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import { saveStoryAction } from "@/app/blog-actions";
import { uploadFile, UploadError } from "@/components/uploads/upload";
import { Markdown } from "@/lib/markdown";
import { UPLOAD_RULES, formatBytes } from "@/lib/uploads/rules";

export type EditorTag = { id: string; name: string };
export type EditorValues = {
  id?: string;
  title: string;
  excerpt: string;
  body: string;
  coverImage: string | null;
  tagIds: string[];
  status: "draft" | "in_review" | "published";
};

const MAX_TITLE = 120;
const MAX_EXCERPT = 200;
const MAX_TAGS = 3;

/**
 * The one editor for members and staff. Members save drafts and send them for
 * review; staff save drafts and publish. All fields are controlled so a save
 * never clears what is on screen.
 */
export function StoryEditor({ values, tags, staff }: { values: EditorValues; tags: EditorTag[]; staff: boolean }) {
  const [state, action, pending] = useActionState(saveStoryAction, undefined);
  const [title, setTitle] = useState(values.title);
  const [excerpt, setExcerpt] = useState(values.excerpt);
  const [body, setBody] = useState(values.body);
  const [tagIds, setTagIds] = useState(values.tagIds);
  const [preview, setPreview] = useState(false);
  const [cover, setCover] = useState<{ url: string | null; uploadId: string | null; removed: boolean }>({
    url: values.coverImage,
    uploadId: null,
    removed: false,
  });
  const [uploading, setUploading] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  // A claimed upload can't be claimed twice: once saved, it's just the cover.
  const [savedAt, setSavedAt] = useState(state?.ok);
  if (state?.ok !== savedAt) {
    setSavedAt(state?.ok);
    if (state?.ok) setCover((c) => ({ url: c.removed ? null : c.url, uploadId: null, removed: false }));
  }

  async function pickCover(file: File) {
    setUploadError(null);
    setUploading(0);
    try {
      const up = await uploadFile(file, "cover", setUploading);
      setCover({ url: up.url, uploadId: up.uploadId, removed: false });
    } catch (e) {
      setUploadError(e instanceof UploadError ? e.message : "The upload didn't work. Please try again.");
    } finally {
      setUploading(null);
    }
  }

  const published = values.status === "published";
  const words = body.trim() ? body.trim().split(/\s+/).length : 0;

  return (
    <form action={action} className="space-y-5">
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <input type="hidden" name="coverUploadId" value={cover.uploadId ?? ""} />
      <input type="hidden" name="removeCover" value={cover.removed ? "1" : ""} />

      <div className="card space-y-5 p-5 sm:p-6">
        <div>
          <label htmlFor="story-title" className="label">
            Title
          </label>
          <input
            id="story-title"
            name="title"
            required
            maxLength={MAX_TITLE}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="input h-11 text-base font-semibold"
            placeholder="What we learned pricing our first B2B contract"
          />
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="story-excerpt" className="label">
              Summary
            </label>
            <span className={`text-xs ${excerpt.length > MAX_EXCERPT - 20 ? "text-warning" : "text-subtle"}`}>
              {excerpt.length}/{MAX_EXCERPT}
            </span>
          </div>
          <textarea
            id="story-excerpt"
            name="excerpt"
            rows={2}
            maxLength={MAX_EXCERPT}
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            className="input resize-none"
            placeholder="One or two sentences. Shown on the blog and when the post is shared."
          />
        </div>

        <div>
          <p className="label">Cover image</p>
          {cover.url && !cover.removed ? (
            <div className="overflow-hidden rounded-md border border-line">
              {/* eslint-disable-next-line @next/next/no-img-element -- member upload on R2 */}
              <img src={cover.url} alt="Cover preview" className="aspect-[16/9] w-full object-cover" />
              <div className="flex flex-wrap gap-2 border-t border-line bg-surface-2 p-2.5">
                <button type="button" className="btn-ghost btn-sm" disabled={uploading !== null} onClick={() => fileInput.current?.click()}>
                  {uploading !== null ? `Uploading… ${Math.round(uploading * 100)}%` : "Replace"}
                </button>
                <button
                  type="button"
                  className="btn-quiet btn-sm"
                  disabled={uploading !== null}
                  onClick={() => setCover((c) => ({ url: c.uploadId ? null : c.url, uploadId: null, removed: true }))}
                >
                  Remove
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              disabled={uploading !== null}
              onClick={() => fileInput.current?.click()}
              className="flex w-full items-center gap-3 rounded-md border border-dashed border-line-strong px-4 py-4 text-left text-sm text-muted transition-colors hover:bg-surface-2 hover:text-ink"
            >
              <ImagePlus className="h-5 w-5 shrink-0" aria-hidden />
              <span>
                {uploading !== null ? (
                  `Uploading… ${Math.round(uploading * 100)}%`
                ) : (
                  <>
                    <span className="font-semibold text-ink">Add a cover image</span> (optional). A wide photo works best. JPG, PNG or WebP, up to{" "}
                    {formatBytes(UPLOAD_RULES.cover.maxBytes)}.
                  </>
                )}
              </span>
            </button>
          )}
          {uploadError && (
            <p role="alert" className="mt-2 text-sm text-danger">
              {uploadError}
            </p>
          )}
          <input
            ref={fileInput}
            type="file"
            accept={Object.keys(UPLOAD_RULES.cover.types).join(",")}
            className="hidden"
            aria-label="Choose a cover image"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void pickCover(f);
            }}
          />
        </div>

        <fieldset>
          <legend className="label">
            Topics <span className="font-normal text-subtle">· up to {MAX_TAGS}</span>
          </legend>
          <div className="flex flex-wrap gap-1.5">
            {tags.map((t) => {
              const on = tagIds.includes(t.id);
              const full = !on && tagIds.length >= MAX_TAGS;
              return (
                <label
                  key={t.id}
                  className={`chip h-7 cursor-pointer px-2.5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${
                    on ? "bg-brand-soft text-brand-text" : full ? "cursor-not-allowed opacity-50" : "hover:text-ink"
                  }`}
                >
                  <input
                    type="checkbox"
                    name="tagIds"
                    value={t.id}
                    checked={on}
                    disabled={full}
                    onChange={() => setTagIds((ids) => (on ? ids.filter((x) => x !== t.id) : [...ids, t.id]))}
                    className="sr-only"
                  />
                  {t.name}
                </label>
              );
            })}
          </div>
        </fieldset>
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2">
          <div role="tablist" aria-label="Editor mode" className="flex gap-1">
            {(["Write", "Preview"] as const).map((label) => {
              const active = (label === "Preview") === preview;
              return (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPreview(label === "Preview")}
                  className={`rounded-md px-3 py-1.5 text-sm font-semibold ${active ? "bg-surface-3 text-ink" : "text-muted hover:text-ink"}`}
                >
                  {label}
                </button>
              );
            })}
          </div>
          <span className="text-xs text-subtle">
            {words} {words === 1 ? "word" : "words"} · about {Math.max(1, Math.round(words / 230))} min read
          </span>
        </div>
        <label htmlFor="story-body" className="sr-only">
          Story
        </label>
        <textarea
          id="story-body"
          name="body"
          rows={22}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          hidden={preview}
          className="block w-full resize-y bg-surface px-5 py-4 font-mono text-[14px] leading-relaxed text-ink outline-none placeholder:text-subtle"
          placeholder={"Start with the problem you had.\n\n## What we tried\n\nWrite it the way you would explain it to a founder over coffee."}
        />
        {preview && (
          <div className="min-h-[24rem] px-5 py-5 sm:px-8">
            {title && <h2 className="mb-4 text-2xl font-semibold tracking-tight text-ink">{title}</h2>}
            {body.trim() ? <Markdown source={body} /> : <p className="text-sm text-muted">Nothing to preview yet.</p>}
          </div>
        )}
        <details className="border-t border-line bg-surface-2 px-5 py-3 text-sm text-muted">
          <summary className="cursor-pointer font-semibold text-ink">Formatting help</summary>
          <ul className="mt-2 grid gap-x-8 gap-y-1 sm:grid-cols-2">
            <li>
              <code className="font-mono text-ink">## Heading</code> section heading
            </li>
            <li>
              <code className="font-mono text-ink">### Smaller heading</code>
            </li>
            <li>
              <code className="font-mono text-ink">**bold**</code> and <code className="font-mono text-ink">*italic*</code>
            </li>
            <li>
              <code className="font-mono text-ink">[link text](https://…)</code>
            </li>
            <li>
              <code className="font-mono text-ink">- item</code> or <code className="font-mono text-ink">1. item</code> for lists
            </li>
            <li>
              <code className="font-mono text-ink">&gt; quote</code>
            </li>
            <li>
              <code className="font-mono text-ink">`code`</code>, or <code className="font-mono text-ink">```</code> on its own line for a block
            </li>
            <li>
              <code className="font-mono text-ink">---</code> on its own line for a divider
            </li>
          </ul>
          <p className="mt-2">Leave a blank line between paragraphs. Images and HTML aren&apos;t supported in the story itself.</p>
        </details>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        {published ? (
          <button type="submit" name="intent" value="save" className="btn-primary" disabled={pending || uploading !== null}>
            {pending ? "Saving…" : "Save changes"}
          </button>
        ) : (
          <>
            <button type="submit" name="intent" value={staff ? "publish" : "submit"} className="btn-primary" disabled={pending || uploading !== null}>
              {staff ? "Publish" : "Send for review"}
            </button>
            <button type="submit" name="intent" value="save" className="btn-ghost" disabled={pending || uploading !== null}>
              {pending ? "Saving…" : values.status === "draft" ? "Save draft" : "Save changes"}
            </button>
          </>
        )}
        {state?.error && (
          <p role="alert" className="text-sm text-danger">
            {state.error}
          </p>
        )}
        {state?.ok && !state.error && (
          <p role="status" className="text-sm text-success">
            Saved
          </p>
        )}
      </div>
    </form>
  );
}
