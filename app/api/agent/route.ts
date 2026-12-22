import type { NextRequest } from "next/server";
import { Forbidden, Unauthorized } from "@/lib/data/auth";
import { AgentInputError, DailyLimitReached, prepareTurn } from "@/lib/data/agent";
import { AiUnavailable, streamChat } from "@/lib/ai/workers-ai";

// One turn with the AI Founder Agent, streamed as newline-delimited JSON:
//   {"type":"start","conversationId":"…","sources":[…],"usage":{…}}
//   {"type":"delta","text":"…"}            (many)
//   {"type":"done","messageId":"…"}  or  {"type":"error","message":"…"}
// A route handler rather than a server action, because actions can't stream.
// Authorization, the daily allowance and grounding all live in the DAL.

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);

  let turn: Awaited<ReturnType<typeof prepareTurn>>;
  try {
    turn = await prepareTurn(body);
  } catch (err) {
    return turnError(err);
  }

  let answer: ReadableStream<string>;
  try {
    answer = await streamChat(turn.modelMessages, { signal: request.signal });
  } catch (err) {
    await turn.rollback().catch(() => {});
    return turnError(err);
  }

  const encoder = new TextEncoder();
  const line = (o: unknown) => encoder.encode(`${JSON.stringify(o)}\n`);

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      // If the member presses Stop or closes the tab, generation stops (the
      // request's signal) and the answer so far is still saved below.
      const send = (o: unknown) => {
        try {
          controller.enqueue(line(o));
        } catch {}
      };
      send({ type: "start", conversationId: turn.conversationId, sources: turn.sources, usage: turn.usage });
      let text = "";
      const reader = answer.getReader();
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          text += value;
          send({ type: "delta", text: value });
        }
      } catch (err) {
        console.error("[agent] stream interrupted", err);
      }

      try {
        if (text.trim()) {
          // A stopped or interrupted answer is kept as far as it got.
          const saved = await turn.save(text);
          send({ type: "done", messageId: saved.id });
        } else {
          await turn.rollback();
          send({ type: "error", message: new AiUnavailable().message });
        }
      } catch (err) {
        console.error("[agent] could not save the answer", err);
        send({ type: "error", message: "The answer couldn't be saved. Try again." });
      }
      try {
        controller.close();
      } catch {}
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Accel-Buffering": "no",
    },
  });
}

function turnError(err: unknown): Response {
  if (err instanceof DailyLimitReached) {
    return Response.json({ code: "limit_reached", message: err.message, usage: err.usage }, { status: 429 });
  }
  if (err instanceof AgentInputError) return Response.json({ code: "invalid", message: err.message }, { status: 400 });
  if (err instanceof AiUnavailable) return Response.json({ code: "unavailable", message: err.message }, { status: 503 });
  if (err instanceof Unauthorized) return Response.json({ code: "unauthorized", message: "Sign in again to continue." }, { status: 401 });
  if (err instanceof Forbidden) return Response.json({ code: "forbidden", message: err.message }, { status: 403 });
  console.error("[agent]", err);
  return Response.json({ code: "error", message: "Something went wrong. Try again." }, { status: 500 });
}
