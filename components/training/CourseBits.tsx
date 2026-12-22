import { BookOpen, GraduationCap } from "lucide-react";
import { TierBadge } from "@/components/Tier";
import type { CourseAccess, CourseKind, CourseLevel } from "@/lib/data/courses";

// Small pieces shared by the catalogue, the course page and the lesson reader.
// Server-safe: no hooks.

const KIND: Record<CourseKind, string> = { tool_training: "Tool training", program: "Program" };
const LEVEL: Record<CourseLevel, string> = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" };

export const kindLabel = (k: CourseKind) => KIND[k];
export const levelLabel = (l: CourseLevel) => LEVEL[l];

/** The course's cover, or a quiet placeholder naming what it is. */
export function CourseCover({
  image,
  kind,
  level,
  className = "",
  compact = false,
}: {
  image: string | null;
  kind: CourseKind;
  level: CourseLevel;
  className?: string;
  /** Thumbnail size: icon only. */
  compact?: boolean;
}) {
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element -- staff upload, already resized
    return <img src={image} alt="" className={`object-cover ${compact ? "" : "w-full"} ${className}`} />;
  }
  const Icon = kind === "program" ? GraduationCap : BookOpen;
  return (
    <div className={`flex flex-col items-center justify-center gap-2 bg-surface-3 text-subtle ${compact ? "" : "w-full"} ${className}`} aria-hidden>
      <Icon className={compact ? "h-5 w-5" : "h-7 w-7"} strokeWidth={1.5} />
      {!compact && (
        <span className="text-xs font-medium">
          {KIND[kind]} · {LEVEL[level]}
        </span>
      )}
    </div>
  );
}

/** How the viewer gets this course, in one badge. */
export function AccessBadge({ access }: { access: CourseAccess }) {
  switch (access.state) {
    case "free":
      return <span className="inline-flex h-6 items-center rounded-md bg-success-soft px-2 text-xs font-semibold text-success">Free</span>;
    case "included":
      return <span className="inline-flex h-6 items-center rounded-md bg-brand-soft px-2 text-xs font-semibold text-brand-text">Included with your plan</span>;
    case "purchased":
      return <span className="inline-flex h-6 items-center rounded-md bg-brand-soft px-2 text-xs font-semibold text-brand-text">Yours</span>;
    case "staff":
      return <span className="chip">Staff access</span>;
    case "buy":
      return (
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex h-6 items-center rounded-md border border-line-strong px-2 text-xs font-semibold text-ink">{access.priceLabel} to buy</span>
          <TierBadge tier={access.minTier} prefix="or" />
        </span>
      );
    case "upgrade":
      return <TierBadge tier={access.minTier} />;
  }
}

export function ProgressBar({ value, label }: { value: number; label?: string }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  return (
    <div>
      <div
        className="h-1.5 w-full overflow-hidden rounded-full bg-surface-3"
        role="progressbar"
        aria-valuenow={v}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label ?? "Course progress"}
      >
        <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

export function minutes(n: number) {
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60);
  const m = n % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export function reviewedLabel(date: Date) {
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}
