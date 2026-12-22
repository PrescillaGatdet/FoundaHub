import Link from "next/link";
import { Users } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { TierBadge, UpgradeCallout } from "@/components/Tier";
import { FocusWeekChart } from "@/components/workspace/FocusWeekChart";
import { getWorkspaceLobby, type RoomDTO } from "@/lib/data/workspace";
import { ROOM_KIND_LABEL, formatHours } from "@/lib/workspace/rules";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Live Workspace",
  description: "Work alongside other founders on live video and track your focus hours.",
};

export default async function WorkspacePage() {
  const lobby = await getWorkspaceLobby();
  const stats = lobby.viewer?.stats;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="text-xl font-semibold tracking-tight text-ink">Live Workspace</h1>
          <p className="mt-1 text-sm text-muted">
            Work alongside other founders on camera. Pick a room, say what you&apos;re working on, and get to it.
          </p>
        </div>
        <dl className="flex items-center gap-5 text-sm">
          <div className="flex items-center gap-2">
            <span className={`h-2 w-2 rounded-full ${lobby.liveCount > 0 ? "bg-live" : "bg-line-strong"}`} aria-hidden />
            <dt className="sr-only">Working now</dt>
            <dd>
              <span className="font-semibold text-ink">{lobby.liveCount}</span> <span className="text-muted">working now</span>
            </dd>
          </div>
          <div>
            <dt className="sr-only">Community focus this week</dt>
            <dd>
              <span className="font-semibold text-ink">{formatHours(lobby.communityWeekSeconds)}</span>{" "}
              <span className="text-muted">focused this week</span>
            </dd>
          </div>
        </dl>
      </header>

      {lobby.viewer?.activeRoomSlug && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand/30 bg-brand-soft px-5 py-3">
          <p className="text-sm text-ink">
            <span className="font-semibold">Your session is still open.</span> Rejoin to keep the clock running.
          </p>
          <Link href={`/workspace/${lobby.viewer.activeRoomSlug}`} className="btn-primary btn-sm">
            Rejoin room
          </Link>
        </div>
      )}

      {stats && (
        <section aria-labelledby="your-focus" className="grid gap-3 lg:grid-cols-[1fr_1.15fr]">
          <h2 id="your-focus" className="sr-only">
            Your focus
          </h2>
          <div className="grid grid-cols-2 gap-3">
            <StatTile label="Today" value={formatHours(stats.todaySeconds)} />
            <StatTile label="This week" value={formatHours(stats.weekSeconds)} />
            <StatTile label="Streak" value={`${stats.streakDays} ${stats.streakDays === 1 ? "day" : "days"}`} hint="Days with 15+ minutes" />
            <StatTile
              label="All time"
              value={formatHours(stats.allTimeSeconds)}
              hint={`${stats.sessionCount} ${stats.sessionCount === 1 ? "session" : "sessions"}`}
            />
          </div>
          <FocusWeekChart days={stats.last7Days} />
        </section>
      )}

      <div className="grid gap-5 xl:grid-cols-[1fr_300px]">
        <section aria-labelledby="rooms">
          <h2 id="rooms" className="section-title mb-3">
            Rooms
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {lobby.rooms.map((room) => (
              <RoomCard key={room.slug} room={room} signedIn={!!lobby.viewer} />
            ))}
          </div>
        </section>

        <aside aria-labelledby="leaderboard" className="space-y-3">
          <div className="card p-4">
            <h2 id="leaderboard" className="section-title">
              This week&apos;s hours
            </h2>
            <p className="text-xs text-muted">Resets Monday. Verified time in rooms only.</p>
            {lobby.leaderboard.length === 0 ? (
              <p className="mt-4 text-sm text-muted">No hours logged yet this week. Be the first.</p>
            ) : (
              <ol className="mt-4 space-y-3">
                {lobby.leaderboard.map((e, i) => {
                  const max = lobby.leaderboard[0].seconds || 1;
                  return (
                    <li key={e.slug}>
                      <div className="flex items-center gap-2.5">
                        <span className="w-4 text-right text-xs font-semibold tabular-nums text-subtle">{i + 1}</span>
                        <Avatar name={e.name} image={e.image} color={e.color} size={28} />
                        <Link
                          href={`/people/${e.slug}`}
                          className={`min-w-0 flex-1 truncate text-sm hover:underline ${e.isViewer ? "font-semibold text-brand-text" : "font-medium text-ink"}`}
                        >
                          {e.isViewer ? "You" : e.name}
                        </Link>
                        <span className="text-sm font-semibold tabular-nums text-ink">{formatHours(e.seconds)}</span>
                      </div>
                      <div className="ml-[3.25rem] mt-1 h-1 rounded-full bg-surface-3" aria-hidden>
                        <div
                          className={`h-1 rounded-full ${e.isViewer ? "bg-brand" : "bg-brand/40"}`}
                          style={{ width: `${Math.max(4, (e.seconds / max) * 100)}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>

          <div className="card p-4 text-sm text-muted">
            <h3 className="section-title">Room etiquette</h3>
            <ul className="mt-2 list-disc space-y-1.5 pl-4 marker:text-subtle">
              <li>Camera on if you can. It&apos;s what makes this work.</li>
              <li>Mics are muted by default. Quick hellos are welcome.</li>
              <li>Post your goal and update it when you finish.</li>
              <li>Nothing is recorded. Keep screens and secrets to yourself.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

function StatTile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="card p-4">
      <div className="text-xs font-medium text-muted">{label}</div>
      <div className="mt-1 text-2xl font-semibold tabular-nums tracking-tight text-ink">{value}</div>
      {hint && <div className="mt-0.5 text-xs text-subtle">{hint}</div>}
    </div>
  );
}

function RoomCard({ room, signedIn }: { room: RoomDTO; signedIn: boolean }) {
  const shown = room.participants.slice(0, 5);
  const extra = room.participants.length - shown.length;

  return (
    <div className="card flex flex-col p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="chip">{ROOM_KIND_LABEL[room.kind] ?? room.kind}</span>
        {room.minTier !== "free" && <TierBadge tier={room.minTier} />}
        <span className="ml-auto flex items-center gap-1 text-xs tabular-nums text-muted">
          <Users className="h-3.5 w-3.5" aria-hidden />
          {room.participants.length}/{room.capacity}
        </span>
      </div>
      <h3 className="mt-3 font-semibold text-ink">{room.name}</h3>
      <p className="mt-1 flex-1 text-sm text-muted">{room.description}</p>

      <div className="mt-4 min-h-9">
        {room.participants.length === 0 ? (
          <p className="text-sm text-subtle">Nobody here yet. Start it off.</p>
        ) : (
          <div className="flex items-center gap-3">
            <div className="flex -space-x-2">
              {shown.map((p) => (
                <span key={p.slug} className="rounded-full ring-2 ring-[var(--surface)]" title={p.goal ? `${p.name}: ${p.goal}` : p.name}>
                  <Avatar name={p.name} image={p.image} color={p.color} size={32} />
                </span>
              ))}
              {extra > 0 && (
                <span className="grid h-8 w-8 place-items-center rounded-full bg-surface-3 text-xs font-semibold text-muted ring-2 ring-[var(--surface)]">
                  +{extra}
                </span>
              )}
            </div>
            <p className="min-w-0 truncate text-xs text-muted">
              {shown[0].name.split(" ")[0]}
              {shown[0].goal ? ` is working on ${shown[0].goal}` : " is working"}
            </p>
          </div>
        )}
      </div>

      <div className="mt-4">
        {!signedIn ? (
          <span className="block text-center text-sm text-muted">Sign in to join</span>
        ) : !room.viewerCanJoin ? (
          <UpgradeCallout compact needs={room.minTier} message={`For ${room.minTierName} members`} />
        ) : room.isFull ? (
          <span className="btn-ghost w-full cursor-not-allowed opacity-60">Full right now</span>
        ) : (
          <Link href={`/workspace/${room.slug}`} className="btn-primary w-full">
            {room.participants.length > 0 ? "Join room" : "Open room"}
          </Link>
        )}
      </div>
    </div>
  );
}
