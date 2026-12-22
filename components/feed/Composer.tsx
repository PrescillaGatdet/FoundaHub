"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { Image as ImageIcon, Link2, TrendingUp, Video, X } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { createPostAction } from "@/app/feed-actions";
import { uploadFile, UploadError } from "@/components/uploads/upload";
import { UPLOAD_RULES } from "@/lib/uploads/rules";

type Me = { name: string; image: string | null; color: string };

type Attachment =
  | { kind: "link" }
  | { kind: "image" | "video"; status: "uploading"; progress: number; preview: string }
  | { kind: "image" | "video"; status: "ready"; uploadId: string; preview: string };

const NO_FIELDS = { shipped: "", metric: "", ask: "" };

/** `asUpdate` starts the composer as a progress update (used on the Updates tab). */
export function Composer({ me, asUpdate = false }: { me: Me; asUpdate?: boolean }) {
  const [state, action, pending] = useActionState(createPostAction, undefined);
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [isUpdate, setIsUpdate] = useState(asUpdate);
  const [fields, setFields] = useState(NO_FIELDS);
  const [attachment, setAttachment] = useState<Attachment | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const text = useRef<HTMLTextAreaElement>(null);
  const photoInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const generation = useRef(0);

  // Reset after a successful post (adjusting state during render, not in an effect).
  const [handledOk, setHandledOk] = useState<number | undefined>(undefined);
  if (state?.ok && state.ok !== handledOk) {
    setHandledOk(state.ok);
    setBody("");
    setAttachment(null);
    setFields(NO_FIELDS);
    setIsUpdate(asUpdate);
    setOpen(false);
  }

  // Grow with the text, up to a point.
  useEffect(() => {
    const el = text.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 360)}px`;
    el.style.overflowY = el.scrollHeight > 360 ? "auto" : "hidden";
  }, [body, open]);

  // Free preview object URLs when they're replaced.
  useEffect(() => {
    const preview = attachment && "preview" in attachment ? attachment.preview : null;
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [attachment && "preview" in attachment ? attachment.preview : null]); // eslint-disable-line react-hooks/exhaustive-deps

  async function pick(file: File | undefined, kind: "image" | "video") {
    if (!file) return;
    setOpen(true);
    setUploadError(null);
    const run = ++generation.current;
    const preview = URL.createObjectURL(file);
    setAttachment({ kind, status: "uploading", progress: 0, preview });
    try {
      const done = await uploadFile(file, kind === "image" ? "post_image" : "post_video", (progress) => {
        if (run === generation.current) setAttachment({ kind, status: "uploading", progress, preview });
      });
      if (run === generation.current) setAttachment({ kind, status: "ready", uploadId: done.uploadId, preview });
    } catch (e) {
      if (run !== generation.current) return;
      setAttachment(null);
      setUploadError(e instanceof UploadError ? e.message : "Upload failed. Please try again.");
    }
  }

  function clearAttachment() {
    generation.current++;
    setAttachment(null);
    setUploadError(null);
  }

  const uploading = attachment && "status" in attachment && attachment.status === "uploading";
  const hasMedia = attachment && "status" in attachment && attachment.status === "ready";
  const canPost =
    !pending &&
    !uploading &&
    (isUpdate ? body.trim().length > 0 || fields.shipped.trim().length > 0 : body.trim().length > 0 || !!hasMedia || attachment?.kind === "link");
  const field = (key: keyof typeof NO_FIELDS) => ({
    id: `update-${key}`,
    name: key,
    value: fields[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setFields((f) => ({ ...f, [key]: e.target.value })),
  });

  return (
    <form action={action} className="card p-4">
      <div className="flex gap-3">
        <Avatar name={me.name} image={me.image} color={me.color} size={44} />
        <div className="min-w-0 flex-1">
          <label htmlFor="composer" className="sr-only">
            Write a post
          </label>
          <textarea
            ref={text}
            id="composer"
            name="body"
            rows={open ? 3 : 1}
            value={body}
            onChange={(e) => {
              setBody(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onClick={() => setOpen(true)}
            placeholder={isUpdate ? "How did this week go? What did you learn?" : "Share a win, a lesson, or something useful"}
            maxLength={3000}
            className={`w-full resize-none rounded-md border bg-surface px-3.5 text-[15px] leading-relaxed text-ink placeholder:text-subtle outline-none transition-colors ${
              open ? "border-line-strong py-2.5 focus:border-brand" : "h-11 border-line-strong py-2.5 hover:bg-surface-2"
            }`}
          />

          {isUpdate && open && (
            <fieldset className="mt-2.5 rounded-md border border-line bg-surface-2 p-3">
              <legend className="sr-only">Progress update details</legend>
              <div className="flex items-center justify-between">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-text">
                  <TrendingUp className="h-3.5 w-3.5" aria-hidden />
                  Progress update
                </p>
                <button type="button" onClick={() => setIsUpdate(false)} className="text-xs font-medium text-muted hover:text-ink">
                  Make it a regular post
                </button>
              </div>
              <input type="hidden" name="kind" value="update" />
              <div className="mt-2.5 grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,0.6fr)]">
                <div>
                  <label htmlFor="update-shipped" className="text-xs font-medium text-muted">
                    Shipped
                  </label>
                  <input {...field("shipped")} maxLength={200} placeholder="Launched self-serve sign-up" className="input mt-1 h-9" />
                </div>
                <div>
                  <label htmlFor="update-metric" className="text-xs font-medium text-muted">
                    Numbers <span className="text-subtle">(optional)</span>
                  </label>
                  <input {...field("metric")} maxLength={80} placeholder="+40 users · $2k MRR" className="input mt-1 h-9" />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="update-ask" className="text-xs font-medium text-muted">
                    Need help with <span className="text-subtle">(optional)</span>
                  </label>
                  <input {...field("ask")} maxLength={200} placeholder="Intros to clinic owners in Ontario" className="input mt-1 h-9" />
                </div>
              </div>
            </fieldset>
          )}

          {attachment?.kind === "link" && (
            <div className="mt-2.5 flex items-center gap-2">
              <label htmlFor="videoUrl" className="sr-only">
                Video link
              </label>
              <input id="videoUrl" name="videoUrl" type="url" placeholder="Paste a YouTube, Vimeo or Loom link" className="input" autoFocus />
              <RemoveButton onClick={clearAttachment} label="Remove link" />
            </div>
          )}

          {attachment && attachment.kind !== "link" && (
            <div className="relative mt-2.5 overflow-hidden rounded-md border border-line bg-surface-2">
              {attachment.kind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element -- local preview
                <img src={attachment.preview} alt="Selected photo" className="max-h-80 w-full object-contain" />
              ) : (
                <video src={attachment.preview} className="max-h-80 w-full bg-black" muted playsInline controls={attachment.status === "ready"} />
              )}
              {attachment.status === "uploading" && (
                <div className="absolute inset-x-0 bottom-0 bg-black/60 px-3 py-2">
                  <div className="h-1 overflow-hidden rounded-full bg-white/25" role="progressbar" aria-valuenow={Math.round(attachment.progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="Upload progress">
                    <div className="h-1 rounded-full bg-white transition-[width]" style={{ width: `${Math.round(attachment.progress * 100)}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-white">Uploading… {Math.round(attachment.progress * 100)}%</p>
                </div>
              )}
              <div className="absolute right-2 top-2">
                <RemoveButton onClick={clearAttachment} label={attachment.kind === "image" ? "Remove photo" : "Remove video"} onMedia />
              </div>
              {attachment.status === "ready" && <input type="hidden" name="uploadId" value={attachment.uploadId} />}
            </div>
          )}

          {(state?.error || uploadError) && (
            <p role="alert" className="mt-2 text-sm text-danger">
              {uploadError ?? state?.error}
            </p>
          )}

          <input
            ref={photoInput}
            type="file"
            accept={Object.keys(UPLOAD_RULES.post_image.types).join(",")}
            className="hidden"
            onChange={(e) => {
              void pick(e.target.files?.[0], "image");
              e.target.value = "";
            }}
          />
          <input
            ref={videoInput}
            type="file"
            accept={Object.keys(UPLOAD_RULES.post_video.types).join(",")}
            className="hidden"
            onChange={(e) => {
              void pick(e.target.files?.[0], "video");
              e.target.value = "";
            }}
          />

          {open && (
            <div className="mt-3 flex flex-wrap items-center gap-1">
              {!isUpdate && (
                <button type="button" onClick={() => setIsUpdate(true)} className="btn-quiet btn-sm">
                  <TrendingUp className="h-4 w-4 text-brand-text" aria-hidden />
                  Progress update
                </button>
              )}
              {!attachment && (
                <>
                  <button type="button" onClick={() => photoInput.current?.click()} className="btn-quiet btn-sm">
                    <ImageIcon className="h-4 w-4 text-brand-text" aria-hidden />
                    Photo
                  </button>
                  <button type="button" onClick={() => videoInput.current?.click()} className="btn-quiet btn-sm">
                    <Video className="h-4 w-4 text-brand-text" aria-hidden />
                    Video
                  </button>
                  <button type="button" onClick={() => setAttachment({ kind: "link" })} className="btn-quiet btn-sm">
                    <Link2 className="h-4 w-4 text-brand-text" aria-hidden />
                    Video link
                  </button>
                </>
              )}
              <span className={`ml-auto text-xs tabular-nums ${body.length > 2800 ? "text-warning" : "text-subtle"}`}>
                {body.length > 2500 ? `${3000 - body.length} left` : ""}
              </span>
              <button type="submit" disabled={!canPost} className="btn-primary btn-sm ml-2">
                {pending ? "Posting…" : "Post"}
              </button>
            </div>
          )}
        </div>
      </div>
    </form>
  );
}

function RemoveButton({ onClick, label, onMedia = false }: { onClick: () => void; label: string; onMedia?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`grid h-9 w-9 shrink-0 place-items-center rounded-md ${onMedia ? "bg-black/60 text-white hover:bg-black/75" : "text-muted hover:bg-surface-3"}`}
    >
      <X className="h-4 w-4" aria-hidden />
    </button>
  );
}
