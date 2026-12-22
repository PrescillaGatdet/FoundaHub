import { Star } from "lucide-react";

/** Five stars, filled up to `rating`. Labelled for screen readers. */
export function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  const full = Math.round(rating);
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${full} out of 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          aria-hidden
          style={{ width: size, height: size }}
          className={n <= full ? "fill-current text-warning" : "text-line-strong"}
        />
      ))}
    </span>
  );
}

/** "4.9 (12 reviews)", or "New" when nobody has reviewed yet. */
export function RatingSummary({ ratingAvg, reviewCount }: { ratingAvg: number; reviewCount: number }) {
  if (reviewCount === 0) return <span className="text-subtle">No reviews yet</span>;
  return (
    <span className="inline-flex items-center gap-1">
      <Star className="h-3.5 w-3.5 fill-current text-warning" aria-hidden />
      <span className="font-semibold text-ink">{ratingAvg.toFixed(1)}</span>
      <span className="text-muted">
        ({reviewCount} {reviewCount === 1 ? "review" : "reviews"})
      </span>
    </span>
  );
}
