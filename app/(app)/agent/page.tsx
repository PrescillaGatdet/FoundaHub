import { AgentShell } from "@/components/agent/AgentShell";
import { Chat } from "@/components/agent/Chat";
import { getMyAgentUsage } from "@/lib/data/agent";
import { requireUser } from "@/lib/data/auth";

export const metadata = { title: "AI Founder Agent" };

export default async function AgentPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").slice(0, 100);
  const [me, usage] = await Promise.all([requireUser(), getMyAgentUsage()]);

  return (
    <AgentShell q={q}>
      <Chat conversationId={null} title={null} initialMessages={[]} usage={usage} me={{ name: me.name, image: me.image, color: me.color }} />
    </AgentShell>
  );
}
