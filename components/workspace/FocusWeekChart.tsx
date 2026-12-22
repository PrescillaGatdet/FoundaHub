import type { DayTotalDTO } from "@/lib/data/workspace";
import { formatHours } from "@/lib/workspace/rules";

// Single-series bar chart: focus hours per day, last seven days. One hue (the
// brand colour), today emphasised by full strength, thin bars on a shared
// baseline. Hover or keyboard focus shows the exact value; screen readers get
// the same numbers as a list.

export function FocusWeekChart({ days }: { days: DayTotalDTO[] }) {
  // Scale to at least 2h so a 10-minute day doesn't render as a full bar.
  const max = Math.max(2 * 3600, ...days.map((d) => d.seconds));
  const total = days.reduce((n, d) => n + d.seconds, 0);

  return (
    <div className="card p-5">
      <div className="flex items-baseline justify-between">
        <h3 className="section-title">Your focus, last 7 days</h3>
        <span className="text-xs text-muted">
          <span className="font-semibold tabular-nums text-ink">{formatHours(total)}</span> total
        </span>
      </div>

      <div className="relative mt-5 h-32" aria-hidden>
        <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-line" />
        <span className="absolute -top-2 right-0 bg-surface pl-1 text-[10px] tabular-nums text-subtle">{formatHours(max)}</span>

        <div className="relative flex h-full items-end gap-3 border-b border-line-strong">
          {days.map((d, i) => {
            const isToday = i === days.length - 1;
            const pct = (d.seconds / max) * 100;
            return (
              <div key={d.date} tabIndex={0} className="group relative flex h-full flex-1 items-end justify-center outline-none">
                <div
                  className={`w-full max-w-7 rounded-t-sm transition-colors ${
                    isToday ? "bg-brand" : "bg-brand/40 group-hover:bg-brand/60 group-focus-visible:bg-brand/60"
                  } ${d.seconds === 0 ? "opacity-0" : ""}`}
                  style={{ height: `${Math.max(pct, d.seconds > 0 ? 3 : 0)}%` }}
                />
                <div className="pointer-events-none absolute bottom-full z-10 mb-1 hidden whitespace-nowrap rounded-md bg-ink px-2 py-1 text-xs text-surface group-hover:block group-focus-visible:block">
                  {d.label} · <span className="font-semibold tabular-nums">{formatHours(d.seconds)}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="mt-1.5 flex gap-3" aria-hidden>
        {days.map((d, i) => (
          <span key={d.date} className={`flex-1 text-center text-[11px] ${i === days.length - 1 ? "font-semibold text-ink" : "text-muted"}`}>
            {d.label}
          </span>
        ))}
      </div>

      <ul className="sr-only">
        {days.map((d) => (
          <li key={d.date}>
            {d.label}: {formatHours(d.seconds)}
          </li>
        ))}
      </ul>
    </div>
  );
}
