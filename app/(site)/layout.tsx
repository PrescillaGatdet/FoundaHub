import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { getAuthIdentity } from "@/lib/data/auth";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const identity = await getAuthIdentity();
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <SiteHeader signedIn={!!identity} />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </div>
  );
}
