import Link from "next/link";
import { MessageSquarePlus, Search } from "lucide-react";
import { listMyConversations } from "@/lib/data/agent";
import { shortAgo } from "@/lib/format";

// The agent's two columns: the member's conversations, and the open chat.
// On small screens the list folds into a disclosure above the chat.

export async function AgentShell({ activeId, q = "", children }: { activeId?: string; q?: string; children: React.ReactNode }) {
  const conversations = await listMyConversations(q);
  const searching = q.trim().length >= 2;

  const list = (where: "side" | "fold") => (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2 p-3">
        <Link href="/agent" className="btn-primary w-full">
          <MessageSquarePlus className="h-4 w-4" aria-hidden />
          New chat
        </Link>
        <form action="/agent" role="search" className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-subtle" aria-hidden />
          <label htmlFor={`agent-search-${where}`} className="sr-only">
            Search your chats
          </label>
          <input id={`agent-search-${where}`} name="q" type="search" defaultValue={q} placeholder="Search your chats" className="input h-8 pl-8 text-[13px]" />
        </form>
      </div>

      <nav aria-label="Your conversations" className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        {searching && (
          <p className="px-2 pb-2 text-xs text-subtle">
            {conversations.length === 0 ? "No chats match" : `${conversations.length} matching`} &ldquo;{q.trim()}&rdquo;.{" "}
            <Link href={`/search?q=${encodeURIComponent(q.trim())}`} className="link">
              Search Founda
            </Link>{" "}
            ·{" "}
            <Link href="/agent" className="link">
              Clear
            </Link>
          </p>
        )}
        {conversations.length === 0 && !searching ? (
          <p className="px-2 py-3 text-[13px] text-subtle">Your chats will appear here.</p>
        ) : (
          <ul className="space-y-0.5">
            {conversations.map((c) => {
              const active = c.id === activeId;
              return (
                <li key={c.id}>
                  <Link
                    href={`/agent/${c.id}`}
                    aria-current={active ? "page" : undefined}
                    className={`block rounded-md px-2.5 py-2 text-[13px] transition-colors ${
                      active ? "bg-brand-soft font-medium text-brand-text" : "text-ink hover:bg-surface-3"
                    }`}
                  >
                    <span className="line-clamp-1">{c.title}</span>
                    <span className={`text-xs ${active ? "text-brand-text/80" : "text-subtle"}`}>{shortAgo(c.updatedAt)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </nav>
    </div>
  );

  return (
    <div className="grid gap-4 lg:h-[calc(100vh-6rem)] lg:grid-cols-[248px_minmax(0,1fr)]">
      <aside className="card hidden min-h-0 flex-col lg:flex">{list("side")}</aside>
      <details className="card lg:hidden" open={searching}>
        <summary className="cursor-pointer select-none px-4 py-3 text-sm font-semibold text-ink">
          Your chats{conversations.length > 0 && !searching ? ` (${conversations.length})` : ""}
        </summary>
        <div className="max-h-[50vh] overflow-y-auto border-t border-line">{list("fold")}</div>
      </details>
      <div className="min-h-0 min-w-0">{children}</div>
    </div>
  );
}
