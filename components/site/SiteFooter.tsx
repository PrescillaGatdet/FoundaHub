import Link from "next/link";
import { LogoMark } from "@/components/ui/Logo";

const COLUMNS = [
  { title: "Product", links: [["Live Workspace", "/#workspace"], ["Masterminds", "/#features"], ["Mentorship", "/#features"], ["Pricing", "/pricing"]] },
  { title: "Company", links: [["About", "/about"], ["Contact", "mailto:hello@founda.example"]] },
  { title: "Legal", links: [["Privacy", "/privacy"], ["Terms", "/terms"]] },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:grid-cols-[1.5fr_repeat(3,1fr)]">
        <div>
          <div className="flex items-center gap-2">
            <LogoMark size={22} />
            <span className="font-bold text-ink">Founda</span>
          </div>
          <p className="mt-3 max-w-xs text-sm text-muted">The community for founders building in Canada and the United States.</p>
        </div>
        {COLUMNS.map((c) => (
          <div key={c.title}>
            <h2 className="text-[13px] font-semibold text-ink">{c.title}</h2>
            <ul className="mt-3 space-y-2">
              {c.links.map(([label, href]) => (
                <li key={label}>
                  <Link href={href} className="text-sm text-muted hover:text-ink">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-5 py-5 text-xs text-subtle">
          <span>© {new Date().getFullYear()} Founda. All rights reserved.</span>
          <span>Built for founders in Canada and the US</span>
        </div>
      </div>
    </footer>
  );
}
