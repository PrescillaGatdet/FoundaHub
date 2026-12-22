"use client";

import { useEffect, useRef } from "react";
import { Avatar } from "@/components/Avatar";
import { formatClock, formatHours } from "@/lib/workspace/rules";
import { MicOffIcon } from "./icons";

// One person in the grid. The <video> stays mounted even with the camera off —
// it is also what plays their audio — and their photo or initials sit over it.
// Tiles are dark in both themes: video always reads best on near-black.

export function VideoTile({
  stream,
  name,
  image,
  color,
  goal,
  sessionSeconds,
  todaySeconds,
  cameraOn,
  micOn,
  isSelf = false,
  status,
}: {
  stream: MediaStream | null;
  name: string;
  image: string | null;
  color: string;
  goal: string | null;
  sessionSeconds: number;
  todaySeconds: number;
  cameraOn: boolean;
  micOn: boolean;
  isSelf?: boolean;
  /** Shown over the tile while video is not yet flowing. */
  status?: string | null;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const trackKey = stream?.getTracks().map((t) => t.id).join(",") ?? "";

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Reassign when the track set changes — some browsers don't pick up tracks
    // added to a stream that is already attached.
    el.srcObject = stream;
    if (stream) el.play().catch(() => {});
  }, [stream, trackKey]);

  const hasVideo = cameraOn && !!stream?.getVideoTracks().some((t) => t.readyState === "live");

  return (
    <div className="group relative aspect-video overflow-hidden rounded-lg bg-neutral-900 ring-1 ring-black/5">
      <video
        ref={ref}
        autoPlay
        playsInline
        muted={isSelf}
        className={`h-full w-full object-cover transition-opacity ${hasVideo ? "opacity-100" : "opacity-0"} ${
          isSelf ? "-scale-x-100" : ""
        }`}
      />

      {!hasVideo && (
        <div className="absolute inset-0 grid place-items-center bg-neutral-900">
          <Avatar name={name} image={image} color={color} size={72} />
        </div>
      )}

      {status && (
        <div className="absolute inset-x-0 top-1/2 mt-14 text-center text-xs font-medium text-neutral-300">
          {status}
        </div>
      )}

      {/* Timers — the point of the room: you can see everyone is putting in the hours. */}
      <div className="absolute left-2.5 top-2.5 flex items-center gap-1.5 rounded bg-black/60 px-2 py-0.5 text-xs font-semibold text-white">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden />
        <span className="tabular-nums">{formatClock(sessionSeconds)}</span>
        <span className="sr-only">in this session</span>
      </div>
      <div className="absolute right-2.5 top-2.5 rounded bg-black/60 px-2 py-0.5 text-xs font-medium text-neutral-200">
        <span className="tabular-nums">{formatHours(todaySeconds)}</span> today
      </div>

      <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 to-transparent px-3 pb-2.5 pt-8">
        <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
          <span className="truncate">{isSelf ? `${name} (you)` : name}</span>
          {!micOn && (
            <span className="text-red-300" title="Muted">
              <MicOffIcon className="h-3.5 w-3.5" />
              <span className="sr-only">Muted</span>
            </span>
          )}
        </div>
        {goal && <p className="truncate text-xs text-neutral-300">Working on: {goal}</p>}
      </div>
    </div>
  );
}
