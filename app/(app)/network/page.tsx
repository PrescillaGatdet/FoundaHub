import Link from "next/link";
import { Search } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { FollowButton } from "@/components/network/FollowButton";
import { getNetwork, NETWORK_ROLES, NETWORK_VIEWS, type NetworkView } from "@/lib/data/network";

export const metadata = { title: "Network" };

const VIEW_LABEL: Record<NetworkView, string> = { everyone: "Everyone", following: "Following", followers: "Followers" };
const ROLE_LABEL: Record<string, string> = { Founder: "Founders", Operator: "Operators", Investor: "Investors", Mentor: "Mentors" };

type Params = { q?: string | string[]; role?: string | string[]; view?: string | string[]; page?: string | string[] };

export default async function NetworkPage({ searchParams }: { searchParams: Promise<Params> }) {
  const raw = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const q = one(raw.q).slice(0, 80);
  const role = (NETWORK_ROLES as readonly string[]).includes(one(raw.role)) ? one(raw.role) : "";
  const view = ((NETWORK_VIEWS as readonly string[]).includes(one(raw.view)) ? one(raw.view) : "everyone") as NetworkView;
  const page = Math.max(0, Number.parseInt(one(raw.page) || "0", 10) || 0);

  const { people, total, hasMore } = await getNetwork({ q, role, view, page });
  const href = (over: Partial<Record<"q" | "role" | "view" | "page", string>>) => {
    const p = new URLSearchParams({ ...(q && { q }), ...(role && { role }), ...(view !== "everyone" && { view }), ...over });
    for (const [k, v] of [...p.entries()]) if (!v || (k === "view" && v === "everyone")) p.delete(k);
    const s = p.toString();
    return s ? `/network?${s}` : "/network";
  };

  return (
    <div className="max-w-[960px] space-y-4">
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Network</h1>
        <p className="mt-1 text-sm text-muted">Find founders, operators, investors and mentors. Follow people to see their posts in your Following feed.</p>
      </header>

      <div className="card space-y-3 p-4">
        <form action="/network" role="search" className="relative">
          {role && <input type="hidden" name="role" value={role} />}
          {view !== "everyone" && <input type="hidden" name="view" value={view} />}
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-subtle" aria-hidden />
          <label htmlFor="network-q" className="sr-only">
            Search people
          </label>
          <input id="network-q" name="q" type="search" defaultValue={q} placeholder="Search by name, company, headline or city" className="input pl-9" />
        </form>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <nav aria-label="Show" className="flex gap-1">
            {NETWORK_VIEWS.map((v) => (
              <Link
                key={v}
                href={href({ view: v, page: "" })}
                aria-current={v === view ? "page" : undefined}
                className={`h-8 rounded-md px-3 text-sm font-semibold leading-8 ${v === view ? "bg-ink text-surface" : "text-muted hover:bg-surface-3 hover:text-ink"}`}
              >
                {VIEW_LABEL[v]}
              </Link>
            ))}
          </nav>
          <nav aria-label="Role" className="flex flex-wrap gap-1.5">
            <Link href={href({ role: "", page: "" })} aria-current={!role ? "true" : undefined} className={`chip h-7 px-2.5 ${!role ? "bg-brand-soft text-brand-text" : "hover:text-ink"}`}>
              All roles
            </Link>
            {NETWORK_ROLES.map((r) => (
              <Link
                key={r}
                href={href({ role: r, page: "" })}
                aria-current={role === r ? "true" : undefined}
                className={`chip h-7 px-2.5 ${role === r ? "bg-brand-soft text-brand-text" : "hover:text-ink"}`}
              >
                {ROLE_LABEL[r]}
              </Link>
            ))}
          </nav>
          <span className="ml-auto text-xs text-muted">
            {total} {total === 1 ? "person" : "people"}
          </span>
        </div>
      </div>

      {people.length === 0 ? (
        <div className="card px-6 py-12 text-center">
          <p className="font-semibold text-ink">
            {view === "following" ? "You're not following anyone yet" : view === "followers" ? "No followers yet" : "Nobody matches that search"}
          </p>
          <p className="mt-1 text-sm text-muted">
            {view === "following" ? "Follow people from their profile or from Everyone." : "Try a different name, company or city."}
          </p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {people.map((p) => (
            <li key={p.slug} className="card flex flex-col items-center p-5 text-center">
              <Link href={`/people/${p.slug}`} className="rounded-full">
                <Avatar name={p.name} image={p.image} color={p.color} size={72} />
              </Link>
              <Link href={`/people/${p.slug}`} className="mt-3 font-semibold text-ink hover:underline">
                {p.name}
              </Link>
              <p className="mt-0.5 line-clamp-2 min-h-10 text-sm text-muted">{p.headline ?? p.role}</p>
              <p className="mt-1 text-xs text-subtle">
                {[p.location, `${p.followerCount} ${p.followerCount === 1 ? "follower" : "followers"}`].filter(Boolean).join(" · ")}
              </p>
              {p.followsYou && !p.isMe && <p className="mt-1 text-xs font-medium text-brand-text">Follows you</p>}
              <div className="mt-4">
                {p.isMe ? (
                  <Link href={`/people/${p.slug}`} className="btn-ghost btn-sm">
                    Your profile
                  </Link>
                ) : (
                  <FollowButton slug={p.slug} name={p.name} initial={p.isFollowing} />
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      {(page > 0 || hasMore) && (
        <nav aria-label="Pages" className="flex justify-center gap-2 pt-2">
          {page > 0 && (
            <Link href={href({ page: page - 1 > 0 ? String(page - 1) : "" })} className="btn-ghost">
              Previous
            </Link>
          )}
          {hasMore && (
            <Link href={href({ page: String(page + 1) })} className="btn-ghost">
              Next
            </Link>
          )}
        </nav>
      )}
    </div>
  );
}
