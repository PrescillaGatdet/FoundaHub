"use client";

import Link from "next/link";
import { Suspense, useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Bell, ChevronDown, LayoutDashboard, LogOut, Menu, Settings, ShieldCheck, User, X, CreditCard } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { Popover } from "@/components/ui/Popover";
import { ThemeSwitch } from "@/components/ui/ThemeToggle";
import { LogoMark } from "@/components/ui/Logo";
import { signOutAction } from "@/app/auth-actions";
import type { NavGroup } from "@/lib/nav";
import { SidebarNav } from "./Sidebar";

type Me = { name: string; slug: string; headline: string | null; image: string | null; color: string; tierName: string; isStaff?: boolean };

export type NotificationItem = { id: string; title: string; href: string; ago: string; unread: boolean };

export function AccountMenu({ me }: { me: Me }) {
  return (
    <Popover
      label="Account menu"
      width="w-72"
      buttonClassName="flex items-center gap-1.5 rounded-md p-1 pr-1.5 hover:bg-surface-3"
      button={
        <>
          <Avatar name={me.name} image={me.image} color={me.color} size={30} />
          <ChevronDown className="h-4 w-4 text-subtle" aria-hidden />
        </>
      }
    >
      {(close) => (
        <div>
          <div className="flex items-center gap-3 border-b border-line p-4">
            <Avatar name={me.name} image={me.image} color={me.color} size={44} />
            <div className="min-w-0">
              <div className="truncate font-semibold text-ink">{me.name}</div>
              <div className="truncate text-xs text-muted">{me.headline ?? me.tierName}</div>
            </div>
          </div>
          <ul className="p-1.5" onClick={close}>
            <MenuLink href={`/people/${me.slug}`} icon={<User className="h-4 w-4" />}>
              View profile
            </MenuLink>
            <MenuLink href="/dashboard" icon={<LayoutDashboard className="h-4 w-4" />}>
              Dashboard
            </MenuLink>
            <MenuLink href="/membership" icon={<CreditCard className="h-4 w-4" />}>
              Membership · {me.tierName}
            </MenuLink>
            <MenuLink href="/settings" icon={<Settings className="h-4 w-4" />}>
              Settings
            </MenuLink>
            {me.isStaff && (
              <MenuLink href="/admin" icon={<ShieldCheck className="h-4 w-4" />}>
                Admin
              </MenuLink>
            )}
          </ul>
          <div className="border-t border-line p-3">
            <div className="mb-1.5 text-xs font-semibold text-subtle">Appearance</div>
            <ThemeSwitch />
          </div>
          <form action={signOutAction} className="border-t border-line p-1.5">
            <button type="submit" className="flex h-9 w-full items-center gap-2.5 rounded-md px-2.5 text-sm font-medium text-muted hover:bg-surface-3 hover:text-ink">
              <LogOut className="h-4 w-4" aria-hidden />
              Sign out
            </button>
          </form>
        </div>
      )}
    </Popover>
  );
}

function MenuLink({ href, icon, children }: { href: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium text-ink hover:bg-surface-3">
        <span className="text-subtle" aria-hidden>
          {icon}
        </span>
        {children}
      </Link>
    </li>
  );
}

export function NotificationsMenu({ items }: { items: NotificationItem[] }) {
  const unread = items.filter((n) => n.unread).length;
  return (
    <Popover
      label={unread ? `Notifications, ${unread} unread` : "Notifications"}
      width="w-80"
      buttonClassName="relative grid h-9 w-9 place-items-center rounded-md text-muted hover:bg-surface-3 hover:text-ink"
      button={
        <>
          <Bell className="h-[19px] w-[19px]" strokeWidth={1.75} aria-hidden />
          {unread > 0 && (
            <span className="absolute right-1 top-1 grid h-4 min-w-4 place-items-center rounded-full bg-live px-1 text-[10px] font-bold text-white">
              {unread}
            </span>
          )}
        </>
      }
    >
      {(close) => (
        <div>
          <div className="border-b border-line px-4 py-3 text-sm font-semibold text-ink">Notifications</div>
          {items.length === 0 ? (
            <p className="px-4 py-8 text-center text-sm text-muted">You&apos;re all caught up.</p>
          ) : (
            <ul className="max-h-96 overflow-y-auto py-1" onClick={close}>
              {items.map((n) => (
                <li key={n.id}>
                  <Link href={n.href} className="flex gap-3 px-4 py-2.5 hover:bg-surface-2">
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.unread ? "bg-brand" : "bg-transparent"}`} aria-hidden />
                    <span className="min-w-0">
                      <span className={`block text-sm ${n.unread ? "font-medium text-ink" : "text-muted"}`}>{n.title}</span>
                      <span className="block text-xs text-subtle">{n.ago}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Popover>
  );
}

export function MobileNav({ groups, me }: { groups: NavGroup[]; me: Me }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="grid h-9 w-9 place-items-center rounded-md text-muted hover:bg-surface-3 lg:hidden"
        aria-label="Open navigation"
      >
        <Menu className="h-5 w-5" aria-hidden />
      </button>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div key={pathname} className="absolute inset-y-0 left-0 w-[84%] max-w-xs overflow-y-auto bg-bg p-4">
            <div className="mb-4 flex items-center justify-between">
              <LogoMark />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-md text-muted hover:bg-surface-3"
                aria-label="Close navigation"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
            <Suspense>
              <SidebarNav groups={groups} me={me} onNavigate={() => setOpen(false)} />
            </Suspense>
          </div>
        </div>
      )}
    </>
  );
}
