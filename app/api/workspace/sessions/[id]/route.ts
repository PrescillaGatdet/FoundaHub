import type { NextRequest } from "next/server";
import { syncSession } from "@/lib/data/workspace";
import { workspaceError } from "@/lib/workspace/http";

// Heartbeat + presence + WebRTC signalling for one live session. A route
// handler rather than a server action: actions from one client run one at a
// time, and a queued heartbeat behind a slow render would stall the video
// handshake. Authorization lives in the DAL (`syncSession`).
export async function POST(request: NextRequest, ctx: RouteContext<"/api/workspace/sessions/[id]">) {
  const { id } = await ctx.params;
  try {
    const body = await request.json().catch(() => null);
    return Response.json(await syncSession(id, body), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return workspaceError(err);
  }
}
