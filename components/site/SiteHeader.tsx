import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { ThemeButton } from "@/components/ui/ThemeToggle";

const LINKS = [
  { href: "/#features", label: "What's inside" },
  { href: "/#workspace", label: "Live Workspace" },
  { href: "/pricing", label: "Pricing" },
];

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5">
        <Logo />
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} className="rounded-md px-3 py-2 text-sm font-medium text-muted hover:text-ink">
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeButton />
          {signedIn ? (
            <Link href="/feed" className="btn-primary">
              Open Founda
            </Link>
          ) : (
            <>
              <Link href="/sign-in" className="btn-quiet hidden sm:inline-flex">
                Sign in
              </Link>
              <Link href="/sign-up" className="btn-primary">
                Join Founda
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
