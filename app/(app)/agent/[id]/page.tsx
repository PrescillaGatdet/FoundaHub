import { notFound } from "next/navigation";
import { AgentShell } from "@/components/agent/AgentShell";
import { Chat } from "@/components/agent/Chat";
import { getMyAgentUsage, getMyConversation } from "@/lib/data/agent";
import { requireUser } from "@/lib/data/auth";

export async function generateMetadata({ params }: PageProps<"/agent/[id]">) {
  const c = await getMyConversation((await params).id);
  return { title: c ? `${c.title} · AI Founder Agent` : "AI Founder Agent" };
}

export default async function ConversationPage({ params, searchParams }: PageProps<"/agent/[id]">) {
  const { id } = await params;
  const q = (((await searchParams).q as string | undefined) ?? "").slice(0, 100);
  const [me, conversation, usage] = await Promise.all([requireUser(), getMyConversation(id), getMyAgentUsage()]);
  if (!conversation) notFound();

  return (
    <AgentShell activeId={conversation.id} q={q}>
      <Chat
        key={conversation.id}
        conversationId={conversation.id}
        title={conversation.title}
        initialMessages={conversation.messages.map(({ id, role, content, sources }) => ({ id, role, content, sources }))}
        usage={usage}
        me={{ name: me.name, image: me.image, color: me.color }}
      />
    </AgentShell>
  );
}
