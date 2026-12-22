import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { Search } from "lucide-react";
import { SidebarNav } from "@/components/app/Sidebar";
import { AccountMenu, MobileNav, NotificationsMenu } from "@/components/app/TopBarMenus";
import { Logo } from "@/components/ui/Logo";
import { getCurrentUser } from "@/lib/data/auth";
import { getMyNotifications } from "@/lib/data/notifications";
import { timeAgo } from "@/lib/format";
import { TIERS } from "@/lib/membership/tiers";
import { navFor } from "@/lib/nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) {
    const path = (await headers()).get("x-pathname") ?? "";
    redirect(`/sign-in${path ? `?next=${encodeURIComponent(path)}` : ""}`);
  }

  const notifications = await getMyNotifications();
  const groups = navFor(user.role);
  const me = {
    name: user.name,
    slug: user.slug,
    headline: user.headline,
    image: user.image,
    color: user.color,
    tierName: TIERS[user.tier].name,
    isStaff: user.isStaff,
  };

  return (
    <div className="min-h-screen bg-bg">
      <header className="sticky top-0 z-40 border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-[1360px] items-center gap-3 px-4 lg:px-6">
          <MobileNav groups={groups} me={me} />
          <div className="lg:w-[232px]">
            <Logo href="/feed" />
          </div>
          <form action="/search" role="search" className="relative hidden max-w-md flex-1 sm:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" aria-hidden />
            <label htmlFor="global-search" className="sr-only">
              Search Founda
            </label>
            <input
              id="global-search"
              name="q"
              type="search"
              placeholder="Search people, posts and questions"
              className="h-9 w-full rounded-md border border-transparent bg-surface-3 pl-9 pr-3 text-sm text-ink placeholder:text-subtle outline-none transition-colors focus:border-brand focus:bg-surface focus:ring-2 focus:ring-brand/20"
            />
          </form>
          <div className="ml-auto flex items-center gap-1">
            <Link href="/search" className="grid h-9 w-9 place-items-center rounded-md text-muted hover:bg-surface-3 sm:hidden" aria-label="Search">
              <Search className="h-[19px] w-[19px]" aria-hidden />
            </Link>
            <NotificationsMenu
              items={notifications.map((n) => ({ id: n.id, title: n.title, href: n.href, ago: timeAgo(n.createdAt), unread: n.unread }))}
            />
            <AccountMenu me={me} />
          </div>
        </div>
      </header>

      <div className="mx-auto flex max-w-[1360px] gap-6 px-4 lg:px-6">
        <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-[232px] shrink-0 overflow-y-auto pt-5 [scrollbar-width:none] hover:[scrollbar-width:thin] lg:block">
          <Suspense>
            <SidebarNav groups={groups} me={me} />
          </Suspense>
        </aside>
        <main id="main" className="min-w-0 flex-1 py-5">
          {children}
        </main>
      </div>
    </div>
  );
}
