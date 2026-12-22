"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, BookOpen, CalendarDays, GraduationCap, MessageCircleQuestion, Square } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Markdown } from "@/lib/markdown";
import { ConversationMenu } from "@/components/agent/ConversationMenu";

export type ChatSource = { label: string; href: string; kind: "question" | "story" | "course" | "event" };
export type ChatMessage = { id: string; role: "user" | "assistant"; content: string; sources: ChatSource[] };
export type ChatUsage = { used: number; limit: number | null; tierName: string };

type Me = { name: string; image: string | null; color: string };

const STARTERS = [
  "How should I price my first B2B contract?",
  "What grants can an early-stage startup in Canada apply for?",
  "Help me write a 3-sentence pitch for my company.",
  "What should be in a co-founder agreement?",
];

const SOURCE_ICON = { question: MessageCircleQuestion, story: BookOpen, course: GraduationCap, event: CalendarDays };

export function Chat({
  conversationId: initialId,
  title,
  initialMessages,
  usage: initialUsage,
  me,
}: {
  conversationId: string | null;
  title: string | null;
  initialMessages: ChatMessage[];
  usage: ChatUsage;
  me: Me;
}) {
  const router = useRouter();
  const [conversationId, setConversationId] = useState(initialId);
  const [messages, setMessages] = useState(initialMessages);
  const [usage, setUsage] = useState(initialUsage);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const textarea = useRef<HTMLTextAreaElement>(null);
  const pinned = useRef(true);
  const turn = useRef(0);

  const left = usage.limit === null ? null : Math.max(usage.limit - usage.used, 0);
  const outOfMessages = left === 0;

  // Follow the answer as it streams, unless the member has scrolled up to read.
  useEffect(() => {
    const el = scroller.current;
    if (el && pinned.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  // Grow the composer with the text, up to a point.
  useEffect(() => {
    const el = textarea.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  useEffect(() => () => abort.current?.abort(), []);

  async function send(text: string) {
    const message = text.trim();
    if (!message || busy || outOfMessages) return;
    setError(null);
    setBusy(true);
    setInput("");
    pinned.current = true;

    const n = ++turn.current;
    const userId = `local-user-${n}`;
    const answerId = `local-answer-${n}`;
    setMessages((m) => [...m, { id: userId, role: "user", content: message, sources: [] }]);

    const controller = new AbortController();
    abort.current = controller;
    let started = false;
    let gotText = false;

    const fail = (msg: string) => {
      setError(msg);
      if (!gotText) {
        // Nothing was answered: take the message back so it can be sent again.
        setMessages((m) => m.filter((x) => x.id !== userId && x.id !== answerId));
        setInput(message);
      }
    };

    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: conversationId ?? undefined, message }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const body = (await res.json().catch(() => null)) as { message?: string; usage?: ChatUsage } | null;
        if (body?.usage) setUsage(body.usage);
        fail(body?.message ?? "Something went wrong. Try again.");
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as
            | { type: "start"; conversationId: string; sources: ChatSource[]; usage: ChatUsage }
            | { type: "delta"; text: string }
            | { type: "done"; messageId: string }
            | { type: "error"; message: string };

          if (event.type === "start") {
            started = true;
            setUsage(event.usage);
            if (!conversationId) {
              setConversationId(event.conversationId);
              window.history.replaceState(null, "", `/agent/${event.conversationId}`);
            }
            setMessages((m) => [...m, { id: answerId, role: "assistant", content: "", sources: event.sources }]);
          } else if (event.type === "delta") {
            gotText = true;
            setMessages((m) => m.map((x) => (x.id === answerId ? { ...x, content: x.content + event.text } : x)));
          } else if (event.type === "error") {
            fail(event.message);
          }
        }
      }
    } catch (e) {
      if (!(e instanceof DOMException && e.name === "AbortError")) fail("The connection dropped. Try again.");
      else if (!gotText) fail("Stopped.");
    } finally {
      abort.current = null;
      setBusy(false);
      // Refresh the conversation list (new chat, new order).
      if (started) router.refresh();
    }
  }

  return (
    <section className="card flex h-[calc(100vh-9rem)] min-h-[480px] flex-col lg:h-full" aria-label="AI Founder Agent">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[15px] font-semibold text-ink">{title ?? "AI Founder Agent"}</h1>
          <p className="text-xs text-subtle">
            {left === null ? `Unlimited messages on ${usage.tierName}` : `${left} of ${usage.limit} messages left today`}
          </p>
        </div>
        {conversationId && title && <ConversationMenu id={conversationId} title={title} />}
      </header>

      <div
        ref={scroller}
        onScroll={(e) => {
          const el = e.currentTarget;
          pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
        className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6"
        aria-live="polite"
        aria-busy={busy}
      >
        {messages.length === 0 ? (
          <div className="mx-auto max-w-xl pt-6 text-center sm:pt-12">
            <h2 className="text-lg font-semibold tracking-tight text-ink">What are you working on?</h2>
            <p className="mt-1.5 text-sm text-muted">
              Ask about pricing, customers, hiring, fundraising or anything else on your plate. Answers draw on what founders here have shared.
            </p>
            <div className="mt-6 grid gap-2 text-left sm:grid-cols-2">
              {STARTERS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  disabled={busy || outOfMessages}
                  className="rounded-md border border-line bg-surface-2 px-3.5 py-3 text-[13px] text-ink transition-colors hover:border-line-strong hover:bg-surface-3 disabled:opacity-50"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ol className="mx-auto max-w-3xl space-y-6">
            {messages.map((m, i) =>
              m.role === "user" ? (
                <li key={m.id} className="flex justify-end gap-3">
                  <div className="max-w-[85%] whitespace-pre-wrap rounded-lg bg-surface-3 px-4 py-2.5 text-[15px] leading-relaxed text-ink">{m.content}</div>
                  <Avatar name={me.name} image={me.image} color={me.color} size={28} className="mt-1 hidden sm:block" />
                </li>
              ) : (
                <li key={m.id} className="space-y-3">
                  {m.content ? (
                    <Markdown source={m.content} className="text-[15px]" />
                  ) : busy && i === messages.length - 1 ? (
                    <p className="text-sm text-subtle">
                      <span className="inline-block animate-pulse">Thinking…</span>
                    </p>
                  ) : null}
                  {m.sources.length > 0 && (m.content || !busy) && (
                    <div>
                      <p className="eyebrow mb-1.5">Related on Founda</p>
                      <ul className="flex flex-wrap gap-1.5">
                        {m.sources.map((s) => {
                          const Icon = SOURCE_ICON[s.kind];
                          return (
                            <li key={`${s.kind}-${s.href}-${s.label}`}>
                              <Link href={s.href} className="chip max-w-[280px] hover:bg-brand-soft hover:text-brand-text">
                                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                                <span className="truncate">{s.label}</span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                </li>
              ),
            )}
          </ol>
        )}
      </div>

      <div className="border-t border-line px-4 py-3 sm:px-5">
        {error && (
          <p role="alert" className="mx-auto mb-2 max-w-3xl rounded-md bg-danger-soft px-3 py-2 text-[13px] text-danger">
            {error}
          </p>
        )}
        {outOfMessages ? (
          <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 rounded-md bg-brand-soft px-4 py-3">
            <p className="text-[13px] text-brand-text">
              You&apos;ve used today&apos;s {usage.limit} messages on {usage.tierName}. They reset at midnight, or upgrade for more.
            </p>
            <Link href="/pricing" className="btn-primary btn-sm">
              See plans
            </Link>
          </div>
        ) : (
          <form
            className="mx-auto flex max-w-3xl items-end gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              send(input);
            }}
          >
            <label htmlFor="agent-input" className="sr-only">
              Message the AI Founder Agent
            </label>
            <textarea
              id="agent-input"
              ref={textarea}
              rows={1}
              value={input}
              maxLength={4000}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  send(input);
                }
              }}
              placeholder="Ask anything about building your company"
              className="input min-h-10 flex-1 resize-none py-2 leading-relaxed"
            />
            {busy ? (
              <button type="button" onClick={() => abort.current?.abort()} className="btn-ghost h-10 w-10 px-0" aria-label="Stop the answer">
                <Square className="h-3.5 w-3.5 fill-current" aria-hidden />
              </button>
            ) : (
              <button type="submit" disabled={!input.trim()} className="btn-primary h-10 w-10 px-0" aria-label="Send">
                <ArrowUp className="h-4 w-4" aria-hidden />
              </button>
            )}
          </form>
        )}
        <p className="mx-auto mt-2 max-w-3xl text-center text-[11px] text-subtle">
          AI answers can be wrong. Check anything important, and confirm legal, tax and investment questions with a professional.
        </p>
      </div>
    </section>
  );
}
