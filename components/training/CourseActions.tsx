"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Play } from "lucide-react";
import { buyCourseAction, setLessonCompleteAction } from "@/app/training-actions";

/** One-time purchase. The server action redirects to checkout; errors come back here. */
export function BuyCourseButton({ slug, priceLabel, className = "btn-primary w-full" }: { slug: string; priceLabel: string; className?: string }) {
  const [state, action, pending] = useActionState(buyCourseAction, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="slug" value={slug} />
      <button type="submit" className={className} disabled={pending}>
        {pending ? "Opening checkout…" : `Buy for ${priceLabel}`}
      </button>
      {state?.error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function LessonCompleteToggle({ slug, order, initial, nextHref }: { slug: string; order: number; initial: boolean; nextHref: string | null }) {
  const router = useRouter();
  const [done, setDone] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function toggle() {
    const want = !done;
    setError(null);
    setDone(want);
    start(async () => {
      const res = await setLessonCompleteAction(slug, order, want);
      if (!res.ok) {
        setDone(!want);
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={toggle}
        disabled={pending}
        aria-pressed={done}
        className={done ? "btn-ghost" : "btn-primary"}
        data-testid="lesson-complete"
      >
        <Check className="h-4 w-4" aria-hidden />
        {done ? "Completed" : "Mark complete"}
      </button>
      {done && nextHref && (
        <Link href={nextHref} className="link text-sm">
          Next lesson
        </Link>
      )}
      {done && !pending && <span className="sr-only" role="status">Lesson marked complete</span>}
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** YouTube shows a thumbnail first, so nothing loads from the provider until play. */
export function LessonVideo({ video, title }: { video: { kind: "embed"; embedUrl: string; provider: string } | { kind: "file"; url: string }; title: string }) {
  const [playing, setPlaying] = useState(false);
  if (video.kind === "file") {
    return (
      <div className="overflow-hidden rounded-lg border border-line bg-black">
        <video src={video.url} controls playsInline preload="metadata" className="aspect-video w-full" />
      </div>
    );
  }
  const ytId = video.provider === "youtube" ? video.embedUrl.split("/embed/")[1] : null;
  return (
    <div className="overflow-hidden rounded-lg border border-line bg-black">
      <div className="relative aspect-video">
        {playing || !ytId ? (
          <iframe
            src={`${video.embedUrl}${video.embedUrl.includes("?") ? "&" : "?"}autoplay=${playing ? 1 : 0}`}
            title={title}
            className="absolute inset-0 h-full w-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
          />
        ) : (
          <button type="button" onClick={() => setPlaying(true)} className="group absolute inset-0 h-full w-full" aria-label={`Play video: ${title}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- provider thumbnail */}
            <img src={`https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`} alt="" className="h-full w-full object-cover opacity-90 transition-opacity group-hover:opacity-100" />
            <span className="absolute left-1/2 top-1/2 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/70 text-white transition-transform group-hover:scale-105">
              <Play className="ml-0.5 h-6 w-6 fill-current" aria-hidden />
            </span>
          </button>
        )}
      </div>
    </div>
  );
}
