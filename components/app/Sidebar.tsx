"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import type { NavGroup, NavItem } from "@/lib/nav";
import { NavIcon } from "./NavIcon";

type Me = { name: string; slug: string; headline: string | null; image: string | null; color: string };

function isActive(item: NavItem, pathname: string, show: string | null) {
  const [path, query] = item.href.split("?");
  if (query) return pathname === path && `show=${show}` === query;
  if (path === "/feed") return pathname === "/feed" && !show;
  return pathname === path || pathname.startsWith(`${path}/`);
}

export function SidebarNav({ groups, me, onNavigate }: { groups: NavGroup[]; me: Me; onNavigate?: () => void }) {
  const pathname = usePathname();
  const show = useSearchParams().get("show");

  return (
    <nav aria-label="Sections" className="flex flex-col gap-5 pb-8">
      <Link
        href={`/people/${me.slug}`}
        onClick={onNavigate}
        className="flex items-center gap-3 rounded-lg border border-line bg-surface p-3 transition-colors hover:border-line-strong"
      >
        <Avatar name={me.name} image={me.image} color={me.color} size={40} />
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-ink">{me.name}</span>
          <span className="block truncate text-xs text-muted">{me.headline ?? "Add a headline"}</span>
        </span>
      </Link>

      {groups.map((g) => (
        <div key={g.label}>
          <h2 className="px-3 pb-1.5 text-xs font-semibold text-subtle">{g.label}</h2>
          <ul className="space-y-px">
            {g.items.map((item) => {
              const active = isActive(item, pathname, show);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={`flex h-9 items-center gap-3 rounded-md px-3 text-sm transition-colors ${
                      active
                        ? "bg-brand-soft font-semibold text-brand-text"
                        : "font-medium text-muted hover:bg-surface-3 hover:text-ink"
                    }`}
                  >
                    <NavIcon name={item.icon} />
                    <span className="truncate">{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
