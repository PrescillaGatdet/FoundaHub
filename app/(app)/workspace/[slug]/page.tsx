import Link from "next/link";
import { notFound } from "next/navigation";
import { UpgradeCallout } from "@/components/Tier";
import { WorkRoom } from "@/components/workspace/WorkRoom";
import { getCurrentUser } from "@/lib/data/auth";
import { getIceServers, getMyWorkStats, getRoom } from "@/lib/data/workspace";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const room = await getRoom((await params).slug);
  return { title: room ? `${room.name} · Live Workspace` : "Live Workspace" };
}

export default async function WorkRoomPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [room, viewer] = await Promise.all([getRoom(slug), getCurrentUser()]);
  if (!room) notFound();

  // The DAL re-checks all of this on join and on every heartbeat; this only
  // keeps members from opening a camera for a room they can't enter.
  if (!viewer || !room.viewerCanJoin) {
    return (
      <div className="mx-auto max-w-md py-10">
        <Link href="/workspace" className="text-sm font-medium text-muted hover:text-ink">
          ← All rooms
        </Link>
        <div className="card mt-3 p-6">
          <h1 className="text-xl font-semibold tracking-tight text-ink">{room.name}</h1>
          <p className="mt-1 text-sm text-slate-600">{room.description}</p>
          <div className="mt-5">
            <UpgradeCallout needs={room.minTier} message={`${room.name} is for ${room.minTierName} members.`} />
          </div>
        </div>
      </div>
    );
  }

  const stats = await getMyWorkStats();

  return (
    <WorkRoom
      room={{
        slug: room.slug,
        name: room.name,
        description: room.description,
        kind: room.kind,
        capacity: room.capacity,
      }}
      participants={room.participants}
      viewer={{ name: viewer.name, image: viewer.image, color: viewer.color }}
      initialTodaySeconds={stats.todaySeconds}
      iceServers={getIceServers()}
    />
  );
}
