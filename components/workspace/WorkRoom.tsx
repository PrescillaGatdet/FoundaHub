"use client";

import Link from "next/link";
import { CheckCircle2, Hourglass } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { startWorkSessionAction } from "@/app/actions";
import { Avatar } from "@/components/Avatar";
import { Mesh, type PeerMedia } from "@/lib/workspace/mesh";
import {
  GOAL_MAX_LENGTH,
  ROOM_KIND_LABEL,
  SYNC_BUSY_MS,
  SYNC_IDLE_MS,
  formatClock,
  formatHours,
} from "@/lib/workspace/rules";
import type { PeerDTO, RoomParticipantDTO, SyncResultDTO } from "@/lib/data/workspace";
import { VideoTile } from "./VideoTile";
import { CamIcon, CamOffIcon, LeaveIcon, MicIcon, MicOffIcon, TargetIcon } from "./icons";

// The room has four stages:
//   setup   → camera check + "what are you working on?"
//   live    → video grid, timers, controls; heartbeats every few seconds
//   checkin → the 4-hour cap was reached; "still working?"
//   ended   → summary of the sitting
//
// Hours are never computed here — the server counts verified heartbeat time
// and the clocks below only interpolate between syncs.

type Stage = "setup" | "joining" | "live" | "checkin" | "ended";

type Props = {
  room: { slug: string; name: string; description: string; kind: string; capacity: number };
  participants: RoomParticipantDTO[];
  viewer: { name: string; image: string | null; color: string };
  initialTodaySeconds: number;
  iceServers: RTCIceServer[];
};

type Live = { id: string; startedAt: number };

export function WorkRoom({ room, participants, viewer, initialTodaySeconds, iceServers }: Props) {
  const [stage, setStage] = useState<Stage>("setup");
  const [goal, setGoal] = useState("");
  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [session, setSession] = useState<Live | null>(null);
  const [peers, setPeers] = useState<PeerDTO[]>([]);
  const [media, setMedia] = useState<Map<string, PeerMedia>>(new Map());
  const [online, setOnline] = useState(true);
  const [summary, setSummary] = useState<{ focusSeconds: number; reason?: string } | null>(null);

  // Server-anchored clocks: values from the last sync plus local elapsed time.
  const [today, setToday] = useState({ seconds: initialTodaySeconds, at: 0 });
  const [peersAt, setPeersAt] = useState(0);
  const [offset, setOffset] = useState(0);
  const [now, setNow] = useState(0);

  // Refs read by the sync loop without restarting it.
  const tracks = useRef<{ audio: MediaStreamTrack | null; video: MediaStreamTrack | null }>({ audio: null, video: null });
  const meshRef = useRef<Mesh | null>(null);
  const sessionRef = useRef<Live | null>(null);
  const devicesRef = useRef({ camOn: true, micOn: false });
  const goalDirty = useRef<string | null>(null);

  const publishStream = useCallback(() => {
    const list = [tracks.current.video, tracks.current.audio].filter((t): t is MediaStreamTrack => !!t);
    setLocalStream(list.length ? new MediaStream(list) : null);
  }, []);

  // ---------------------------------------------------------------- devices

  const setDevice = useCallback(
    async (kind: "audio" | "video", on: boolean) => {
      const current = tracks.current[kind];
      if (!on) {
        current?.stop();
        tracks.current[kind] = null;
        await meshRef.current?.setTrack(kind, null);
      } else if (!current) {
        try {
          const stream = await navigator.mediaDevices.getUserMedia(
            kind === "video"
              ? { video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } }
              : { audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } },
          );
          const track = kind === "video" ? stream.getVideoTracks()[0] : stream.getAudioTracks()[0];
          tracks.current[kind] = track;
          await meshRef.current?.setTrack(kind, track);
          setMediaError(null);
        } catch {
          setMediaError(
            kind === "video"
              ? "We couldn't reach your camera. Check browser permissions — you can still join with it off."
              : "We couldn't reach your microphone. Check browser permissions.",
          );
          on = false;
        }
      }
      if (kind === "video") setCamOn(on);
      else setMicOn(on);
      devicesRef.current = { ...devicesRef.current, [kind === "video" ? "camOn" : "micOn"]: on };
      publishStream();
    },
    [publishStream],
  );

  const stopDevices = useCallback(() => {
    tracks.current.audio?.stop();
    tracks.current.video?.stop();
    tracks.current = { audio: null, video: null };
    setLocalStream(null);
  }, []);

  // Camera preview on arrival. Mic stays off: these are focus rooms.
  useEffect(() => {
    let cancelled = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" } })
      .then((stream) => {
        const track = stream.getVideoTracks()[0];
        if (cancelled) return track.stop();
        tracks.current.video = track;
        publishStream();
      })
      .catch(() => {
        if (cancelled) return;
        setCamOn(false);
        devicesRef.current.camOn = false;
        setMediaError("Camera unavailable — you can still join and work with it off.");
      });
    return () => {
      cancelled = true;
      tracks.current.audio?.stop();
      tracks.current.video?.stop();
      tracks.current = { audio: null, video: null };
    };
  }, [publishStream]);

  // ---------------------------------------------------------------- session

  const join = useCallback(
    async (opts?: { silent?: boolean }) => {
      setError(null);
      if (!opts?.silent) setStage("joining");
      const res = await startWorkSessionAction({
        roomSlug: room.slug,
        goal,
        cameraOn: devicesRef.current.camOn,
        micOn: devicesRef.current.micOn,
      });
      if (!res.ok) {
        setError(res.error);
        setStage("setup");
        return;
      }
      const live = { id: res.session.sessionId, startedAt: new Date(res.session.startedAt).getTime() };
      sessionRef.current = live;
      setSession(live);
      setToday({ seconds: res.session.todaySeconds, at: Date.now() });
      setOffset(0);
      setNow(Date.now());
      setStage("live");
    },
    [room.slug, goal],
  );
  // The live loop calls the latest `join` without restarting when the goal changes.
  const joinRef = useRef(join);
  useEffect(() => {
    joinRef.current = join;
  }, [join]);

  const endLocally = useCallback(
    (next: "checkin" | "ended", focusSeconds: number, reason?: string) => {
      sessionRef.current = null;
      setSession(null);
      setPeers([]);
      setSummary({ focusSeconds, reason });
      setStage(next);
      if (next === "ended") stopDevices();
    },
    [stopDevices],
  );

  const leave = useCallback(async () => {
    const s = sessionRef.current;
    if (!s) return;
    const elapsed = Math.floor((Date.now() + offset - s.startedAt) / 1000);
    endLocally("ended", elapsed);
    const res = await fetch(`/api/workspace/sessions/${s.id}/leave`, { method: "POST" }).catch(() => null);
    const data = await res?.json().catch(() => null);
    if (data && typeof data.focusSeconds === "number") setSummary({ focusSeconds: data.focusSeconds });
  }, [offset, endLocally]);

  // Closing the tab or navigating away still ends the session promptly. If even
  // this is lost, the server ends it at the last heartbeat anyway.
  useEffect(() => {
    const onHide = () => {
      const s = sessionRef.current;
      if (s) navigator.sendBeacon(`/api/workspace/sessions/${s.id}/leave`);
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      const s = sessionRef.current;
      if (s) fetch(`/api/workspace/sessions/${s.id}/leave`, { method: "POST", keepalive: true }).catch(() => {});
    };
  }, []);

  // The live loop: heartbeat + presence + signalling, then the mesh catches up.
  useEffect(() => {
    if (!session) return;
    const id = session.id;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Signals are acknowledged by id, exactly the ones handled, so one that
    // commits late on the server can never be skipped. `handled` drops a
    // re-delivery if an acknowledgement was lost with a failed request.
    let toAck: number[] = [];
    const handled = new Set<number>();

    const mesh = new Mesh(
      id,
      iceServers,
      (kind) => tracks.current[kind],
      () => setMedia(mesh.media()),
    );
    meshRef.current = mesh;

    const tick = async () => {
      const signals = mesh.drain();
      const acking = toAck;
      const goal = goalDirty.current;
      try {
        const res = await fetch(`/api/workspace/sessions/${id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({
            ack: toAck,
            signals,
            cameraOn: devicesRef.current.camOn,
            micOn: devicesRef.current.micOn,
            ...(goal !== null ? { goal } : {}),
          }),
        });
        if (stopped) return;

        if (res.status === 410) {
          const body = await res.json().catch(() => ({}));
          handleEnded(body.reason);
          return;
        }
        if (res.status === 401 || res.status === 403) {
          const body = await res.json().catch(() => ({}));
          endLocally("ended", 0, body.message ?? "You no longer have access to this room.");
          return;
        }
        if (!res.ok) throw new Error(String(res.status));

        const data: SyncResultDTO = await res.json();
        if (goal !== null && goalDirty.current === goal) goalDirty.current = null;
        const at = Date.now();
        setOnline(true);
        setOffset(data.serverNow - at);
        setToday({ seconds: data.todaySeconds, at });
        setPeers(data.peers);
        setPeersAt(at);

        mesh.reconcile(data.peers.map((p) => p.sessionId));
        toAck = toAck.filter((id) => !acking.includes(id));
        for (const s of data.signals) {
          if (!handled.has(s.id)) {
            handled.add(s.id);
            await mesh.handle(s);
          }
          toAck.push(s.id);
        }
      } catch {
        if (stopped) return;
        mesh.requeue(signals);
        setOnline(false);
      }
      if (!stopped) timer = setTimeout(tick, mesh.isNegotiating() ? SYNC_BUSY_MS : SYNC_IDLE_MS);
    };

    const handleEnded = (reason: string) => {
      if (reason === "max_duration") {
        endLocally("checkin", 0, reason);
      } else if (reason === "stale") {
        // We were offline long enough that the server closed the session at our
        // last heartbeat. Start a fresh one — the gap is not counted.
        sessionRef.current = null;
        setSession(null);
        setNotice("You were offline for a while, so we started a fresh session. Offline time isn't counted.");
        void joinRef.current({ silent: true });
      } else {
        endLocally("ended", 0, "This session was ended — probably by joining from another tab or room.");
      }
    };

    void tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
      mesh.close();
      if (meshRef.current === mesh) meshRef.current = null;
      setMedia(new Map());
    };
  }, [session, iceServers, endLocally]);

  // One clock for every timer on screen.
  useEffect(() => {
    if (stage !== "live") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [stage]);

  // ---------------------------------------------------------------- render

  if (stage === "setup" || stage === "joining") {
    return (
      <Setup
        room={room}
        participants={participants}
        viewer={viewer}
        goal={goal}
        setGoal={setGoal}
        camOn={camOn}
        micOn={micOn}
        localStream={localStream}
        mediaError={mediaError}
        error={error}
        joining={stage === "joining"}
        onToggle={setDevice}
        onJoin={() => void join()}
      />
    );
  }

  if (stage === "checkin" || stage === "ended") {
    return (
      <Summary
        room={room}
        stage={stage}
        summary={summary}
        todaySeconds={today.seconds}
        onContinue={async () => {
          setNotice(null);
          if (stage === "ended" && devicesRef.current.camOn) await setDevice("video", true);
          await join();
        }}
        onWrapUp={() => {
          stopDevices();
          setStage("ended");
        }}
      />
    );
  }

  // live
  const sessionSeconds = session ? (now + offset - session.startedAt) / 1000 : 0;
  const todaySeconds = today.seconds + (today.at ? (now - today.at) / 1000 : 0);
  const peerDrift = peersAt ? (now - peersAt) / 1000 : 0;
  const count = peers.length + 1;
  const cols =
    count === 1 ? "grid-cols-1 max-w-3xl" : count === 2 ? "grid-cols-1 md:grid-cols-2" : count <= 4 ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-3";

  return (
    <div className="-mt-1 flex min-h-[calc(100vh-6rem)] flex-col overflow-hidden rounded-lg bg-neutral-950 text-white">
      {/* Top bar */}
      <div className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden />
              <h1 className="truncate font-semibold">{room.name}</h1>
              <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] font-medium text-neutral-300">
                {ROOM_KIND_LABEL[room.kind] ?? room.kind}
              </span>
            </div>
            <p className="text-xs text-neutral-400">
              {count} of {room.capacity} working · video is peer-to-peer and never recorded
            </p>
          </div>
          <Metric label="This session" value={formatClock(sessionSeconds)} strong />
          <Metric label="Today" value={formatHours(todaySeconds)} />
        </div>
      </div>

      {(notice || !online) && (
        <div className={`px-4 py-2 text-center text-sm ${online ? "bg-white/10 text-neutral-200" : "bg-amber-500/15 text-amber-200"}`}>
          {online ? notice : "Connection lost — reconnecting. Your session is safe for the next minute or so."}
        </div>
      )}

      {/* Grid */}
      <div className="flex flex-1 items-center justify-center p-4">
        <div className={`mx-auto grid w-full max-w-7xl gap-3 ${cols}`}>
          <VideoTile
            isSelf
            stream={localStream}
            name={viewer.name}
            image={viewer.image}
            color={viewer.color}
            goal={goal || null}
            sessionSeconds={sessionSeconds}
            todaySeconds={todaySeconds}
            cameraOn={camOn}
            micOn={micOn}
          />
          {peers.map((p) => {
            const m = media.get(p.sessionId);
            const connected = m?.state === "connected";
            return (
              <VideoTile
                key={p.sessionId}
                stream={m?.stream ?? null}
                name={p.user.name}
                image={p.user.image}
                color={p.user.color}
                goal={p.goal}
                sessionSeconds={(now + offset - new Date(p.startedAt).getTime()) / 1000}
                todaySeconds={p.todaySeconds + peerDrift}
                cameraOn={p.cameraOn && connected}
                micOn={p.micOn}
                status={
                  !m || m.state === "new" || m.state === "connecting"
                    ? "Connecting video…"
                    : m.state === "disconnected"
                      ? "Reconnecting…"
                      : m.state === "failed"
                        ? "Video unavailable on this network"
                        : null
                }
              />
            );
          })}
        </div>
      </div>

      {count === 1 && (
        <p className="pb-2 text-center text-sm text-neutral-400">
          You&apos;re first in. Your time is already counting — others appear here as they join.
        </p>
      )}

      <Controls
        camOn={camOn}
        micOn={micOn}
        goal={goal}
        onToggle={setDevice}
        onGoal={(g) => {
          setGoal(g);
          goalDirty.current = g;
        }}
        onLeave={() => void leave()}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------

function Metric({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className="text-right">
      <div className="text-xs font-medium text-neutral-400">{label}</div>
      <div className={`tabular-nums ${strong ? "text-2xl font-semibold" : "text-lg font-medium text-neutral-200"}`}>{value}</div>
    </div>
  );
}

function Controls({
  camOn,
  micOn,
  goal,
  onToggle,
  onGoal,
  onLeave,
}: {
  camOn: boolean;
  micOn: boolean;
  goal: string;
  onToggle: (kind: "audio" | "video", on: boolean) => void;
  onGoal: (goal: string) => void;
  onLeave: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(goal);

  return (
    <div className="sticky bottom-0 border-t border-white/10 bg-neutral-950">
      {editing && (
        <form
          className="mx-auto flex max-w-xl gap-2 px-4 pt-3"
          onSubmit={(e) => {
            e.preventDefault();
            onGoal(draft.trim());
            setEditing(false);
          }}
        >
          <input
            autoFocus
            value={draft}
            maxLength={GOAL_MAX_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="What are you working on?"
            className="w-full rounded-md border border-white/15 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-neutral-500 outline-none focus:border-emerald-400"
          />
          <button type="submit" className="btn-primary">Save</button>
        </form>
      )}
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-3 px-4 py-3">
        <RoundButton
          label={micOn ? "Mute microphone" : "Unmute microphone"}
          active={micOn}
          onClick={() => onToggle("audio", !micOn)}
        >
          {micOn ? <MicIcon className="h-5 w-5" /> : <MicOffIcon className="h-5 w-5" />}
        </RoundButton>
        <RoundButton
          label={camOn ? "Turn camera off" : "Turn camera on"}
          active={camOn}
          onClick={() => onToggle("video", !camOn)}
        >
          {camOn ? <CamIcon className="h-5 w-5" /> : <CamOffIcon className="h-5 w-5" />}
        </RoundButton>
        <RoundButton
          label="Edit what you're working on"
          active
          onClick={() => {
            setDraft(goal);
            setEditing((v) => !v);
          }}
        >
          <TargetIcon className="h-5 w-5" />
        </RoundButton>
        <button
          type="button"
          onClick={onLeave}
          className="ml-2 inline-flex h-12 items-center gap-2 rounded-full bg-red-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-red-500"
        >
          <LeaveIcon className="h-4 w-4" />
          End session
        </button>
      </div>
    </div>
  );
}

function RoundButton({
  label,
  active,
  onClick,
  children,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`grid h-12 w-12 place-items-center rounded-full transition-colors ${
        active ? "bg-white/10 text-white hover:bg-white/20" : "bg-red-600/90 text-white hover:bg-red-500"
      }`}
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------

function Setup({
  room,
  participants,
  viewer,
  goal,
  setGoal,
  camOn,
  micOn,
  localStream,
  mediaError,
  error,
  joining,
  onToggle,
  onJoin,
}: {
  room: Props["room"];
  participants: RoomParticipantDTO[];
  viewer: Props["viewer"];
  goal: string;
  setGoal: (g: string) => void;
  camOn: boolean;
  micOn: boolean;
  localStream: MediaStream | null;
  mediaError: string | null;
  error: string | null;
  joining: boolean;
  onToggle: (kind: "audio" | "video", on: boolean) => void;
  onJoin: () => void;
}) {
  return (
    <div>
      <Link href="/workspace" className="text-sm font-medium text-muted hover:text-ink">
        ← All rooms
      </Link>

      <div className="mt-3 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div>
          <div className="overflow-hidden rounded-lg bg-neutral-950">
            <VideoTile
              isSelf
              stream={localStream}
              name={viewer.name}
              image={viewer.image}
              color={viewer.color}
              goal={goal || null}
              sessionSeconds={0}
              todaySeconds={0}
              cameraOn={camOn}
              micOn={micOn}
            />
          </div>
          <div className="mt-3 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onToggle("audio", !micOn)}
              className={`btn ${micOn ? "btn-ghost" : "bg-surface-3 text-muted hover:text-ink"}`}
            >
              {micOn ? <MicIcon className="h-4 w-4" /> : <MicOffIcon className="h-4 w-4" />}
              {micOn ? "Mic on" : "Mic off"}
            </button>
            <button
              type="button"
              onClick={() => onToggle("video", !camOn)}
              className={`btn ${camOn ? "btn-ghost" : "bg-surface-3 text-muted hover:text-ink"}`}
            >
              {camOn ? <CamIcon className="h-4 w-4" /> : <CamOffIcon className="h-4 w-4" />}
              {camOn ? "Camera on" : "Camera off"}
            </button>
          </div>
          {mediaError && <p className="mt-2 text-center text-sm text-warning">{mediaError}</p>}
        </div>

        <div className="card p-6">
          <div className="flex items-center gap-2">
            <span className="chip">{ROOM_KIND_LABEL[room.kind] ?? room.kind}</span>
            <span className="text-xs text-slate-500">
              {participants.length} of {room.capacity} seats taken
            </span>
          </div>
          <h1 className="mt-3 text-xl font-semibold tracking-tight text-ink">{room.name}</h1>
          <p className="mt-1 text-sm text-slate-600">{room.description}</p>

          {participants.length > 0 && (
            <div className="mt-5">
              <h2 className="text-xs font-semibold text-subtle">Working here now</h2>
              <ul className="mt-2 space-y-2">
                {participants.map((p) => (
                  <li key={p.slug} className="flex items-center gap-2.5">
                    <Avatar name={p.name} image={p.image} color={p.color} size={30} />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900">{p.name}</div>
                      {p.goal && <div className="truncate text-xs text-slate-500">{p.goal}</div>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form
            className="mt-6"
            onSubmit={(e) => {
              e.preventDefault();
              onJoin();
            }}
          >
            <label htmlFor="goal" className="label">
              What are you working on?
            </label>
            <input
              id="goal"
              className="input"
              value={goal}
              maxLength={GOAL_MAX_LENGTH}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g. Finish the pitch deck financials"
            />
            <p className="mt-1.5 text-xs text-slate-500">
              Shown on your tile. Saying it out loud is half the battle.
            </p>

            {error && (
              <p className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger" role="alert">
                {error}
              </p>
            )}

            <button type="submit" disabled={joining} className="btn-primary mt-4 h-10 w-full">
              {joining ? "Joining…" : "Start focus session"}
            </button>
          </form>

          <ul className="mt-5 list-disc space-y-1.5 pl-4 text-xs text-muted marker:text-subtle">
            <li>Your hours count only while you&apos;re in the room. Closing the tab stops the clock.</li>
            <li>Mics start muted. Unmute to say hello, mute to get back to it.</li>
            <li>Video is never recorded.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

function Summary({
  room,
  stage,
  summary,
  todaySeconds,
  onContinue,
  onWrapUp,
}: {
  room: Props["room"];
  stage: "checkin" | "ended";
  summary: { focusSeconds: number; reason?: string } | null;
  todaySeconds: number;
  onContinue: () => void;
  onWrapUp: () => void;
}) {
  const checkin = stage === "checkin";
  return (
    <div className="mx-auto max-w-lg py-10">
      <div className="card p-8 text-center">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-brand-soft text-brand-text" aria-hidden>
          {checkin ? <Hourglass className="h-6 w-6" /> : <CheckCircle2 className="h-6 w-6" />}
        </div>
        <h1 className="mt-4 text-xl font-semibold tracking-tight text-ink">
          {checkin ? "Four hours in. Still working?" : "Session complete"}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          {checkin
            ? "We cap a single sitting at four hours so an open tab never counts as work. Your time so far is saved."
            : summary?.reason ?? `Nice work in ${room.name}.`}
        </p>

        {!checkin && summary && summary.focusSeconds > 0 && (
          <div className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-md bg-surface-2 p-4">
              <div className="text-xs font-medium text-muted">This session</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{formatHours(summary.focusSeconds)}</div>
            </div>
            <div className="rounded-md bg-surface-2 p-4">
              <div className="text-xs font-medium text-muted">Today</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-slate-900">{formatHours(todaySeconds)}</div>
            </div>
          </div>
        )}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row">
          <button type="button" onClick={onContinue} className="btn-primary flex-1">
            {checkin ? "Keep going" : "Start another session"}
          </button>
          {checkin ? (
            <button type="button" onClick={onWrapUp} className="btn-ghost flex-1">
              Wrap up
            </button>
          ) : (
            <Link href="/workspace" className="btn-ghost flex-1">
              Back to workspace
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
