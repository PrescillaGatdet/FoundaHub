// Workspace rules — pure constants and formatters shared by the DAL, the sync
// route and the room UI. Keep timing knobs here so client and server agree.

/** How often a live client heartbeats while nothing is negotiating. */
export const SYNC_IDLE_MS = 3_000;
/** …and while a video connection is being set up. */
export const SYNC_BUSY_MS = 800;

/**
 * A session with no heartbeat for this long is over, and it ends at its last
 * heartbeat — so a closed lid or a dropped connection never adds hours.
 * Generous on purpose: browsers throttle timers in background tabs.
 */
export const STALE_AFTER_MS = 90_000;

/**
 * One sitting is capped. At the cap the room asks "still working?" and starts a
 * fresh session on yes — an idle tab left overnight cannot farm hours.
 */
export const MAX_SESSION_MS = 4 * 60 * 60 * 1000;

/** A day counts toward a streak once it has at least this much focus. */
export const STREAK_MIN_SECONDS = 15 * 60;

export const GOAL_MAX_LENGTH = 140;

/** Signalling guardrails — a sync body can't be used to stuff the database. */
export const MAX_SIGNALS_PER_SYNC = 60;
export const MAX_SIGNAL_BYTES = 16_000;

/** "2h 05m", "14m", "0m". For totals. */
export function formatHours(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, "0")}m`;
}

/** "1:04:09", "12:30". For a running clock. */
export function formatClock(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(h > 0 ? 2 : 1, "0");
  const ss = String(sec).padStart(2, "0");
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export const ROOM_KIND_LABEL: Record<string, string> = {
  focus: "Deep focus",
  sprint: "Sprint",
  social: "Open floor",
};
