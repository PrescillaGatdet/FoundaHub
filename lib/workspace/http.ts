import "server-only";

import { Forbidden, Unauthorized, UpgradeRequired } from "@/lib/data/auth";
import { SessionEnded } from "@/lib/data/workspace";

/**
 * Maps DAL failures to HTTP for the workspace route handlers. The room client
 * branches on `code`, so it is part of the contract.
 */
export function workspaceError(err: unknown): Response {
  if (err instanceof SessionEnded) {
    return Response.json({ code: "session_ended", reason: err.reason }, { status: 410 });
  }
  if (err instanceof UpgradeRequired) {
    return Response.json({ code: "upgrade_required", needs: err.needs, message: err.message }, { status: 403 });
  }
  if (err instanceof Forbidden) {
    return Response.json({ code: "forbidden", message: err.message }, { status: 403 });
  }
  if (err instanceof Unauthorized) {
    return Response.json({ code: "unauthorized", message: err.message }, { status: 401 });
  }
  console.error("[workspace]", err);
  return Response.json({ code: "error", message: "Something went wrong." }, { status: 400 });
}
