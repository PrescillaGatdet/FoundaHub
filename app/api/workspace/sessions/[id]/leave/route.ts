import type { NextRequest } from "next/server";
import { leaveSession } from "@/lib/data/workspace";
import { workspaceError } from "@/lib/workspace/http";

// POST so `navigator.sendBeacon` can call it while the tab closes.
export async function POST(_request: NextRequest, ctx: RouteContext<"/api/workspace/sessions/[id]/leave">) {
  const { id } = await ctx.params;
  try {
    return Response.json(await leaveSession(id));
  } catch (err) {
    return workspaceError(err);
  }
}
