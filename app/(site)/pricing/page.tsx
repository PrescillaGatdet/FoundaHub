import Link from "next/link";
import type { Metadata } from "next";
import { headers } from "next/headers";
import { Check, Minus } from "lucide-react";
import { getCurrentUser } from "@/lib/data/auth";
import { getMyMembership, type MembershipDTO } from "@/lib/data/membership";
import { billingMode } from "@/lib/billing";
import { startMembershipAction } from "@/app/billing-actions";
import { ActionButton } from "@/components/billing/ActionButton";
import { defaultCurrency, formatMoney, parseCurrency, type Currency } from "@/lib/money";
import {
  TIERS,
  LISTED_TIERS,
  COMPARISON,
  annualSavings,
  priceFor,
  tierAtLeast,
  type BillingInterval,
  type TierId,
} from "@/lib/membership/tiers";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Founda is free to join. Founder Access and Founder Pro add mentor sessions, member courses and members-only events.",
};

export default async function PricingPage({
  searchParams,
}: {
  searchParams: Promise<{ interval?: string; currency?: string; checkout?: string }>;
}) {
  const params = await searchParams;
  const interval: BillingInterval = params.interval === "annual" ? "annual" : "monthly";

  const viewer = await getCurrentUser();
  const membership = viewer ? await getMyMembership() : null;
  const mode = billingMode();

  // A paying member stays in their subscription's currency; everyone else gets
  // a guess from where they are, which they can switch.
  const locked = membership?.subscription?.provider === "stripe" && membership.tier !== "free" ? membership.subscription.currency : null;
  const currency: Currency =
    locked ?? (params.currency ? parseCurrency(params.currency) : defaultCurrency((await headers()).get("cf-ipcountry"), viewer?.timezone));

  const href = (next: { interval?: BillingInterval; currency?: Currency }) =>
    `/pricing?${new URLSearchParams({ interval: next.interval ?? interval, currency: next.currency ?? currency })}`;

  return (
    <div>
      <section className="border-b border-line bg-bg">
        <div className="mx-auto max-w-6xl px-5 py-14 text-center">
          <h1 className="mx-auto max-w-2xl text-balance text-4xl font-semibold leading-tight tracking-tight text-ink sm:text-[44px]">
            Start free. Upgrade when it&apos;s worth it.
          </h1>
          <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-muted">
            The community is free. Paid plans add mentor sessions, member courses and members-only events.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Segmented
              label="Billing period"
              options={[
                { label: "Monthly", href: href({ interval: "monthly" }), active: interval === "monthly" },
                { label: "Yearly · 2 months free", href: href({ interval: "annual" }), active: interval === "annual" },
              ]}
            />
            {!locked && (
              <Segmented
                label="Currency"
                options={[
                  { label: "USD", href: href({ currency: "usd" }), active: currency === "usd" },
                  { label: "CAD", href: href({ currency: "cad" }), active: currency === "cad" },
                ]}
              />
            )}
          </div>

          {params.checkout === "cancelled" && (
            <p className="mx-auto mt-5 max-w-md rounded-md bg-surface-3 px-3 py-2 text-sm text-muted">Checkout cancelled. You haven&apos;t been charged.</p>
          )}
          {mode === "preview" && (
            <p className="mx-auto mt-5 max-w-md rounded-md bg-warning-soft px-3 py-2 text-xs text-warning">
              Test mode: plans switch on instantly and no card is charged. This can&apos;t run on the live site.
            </p>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-12">
        <div className="mx-auto grid max-w-5xl gap-4 md:grid-cols-3">
          {LISTED_TIERS.map((id) => (
            <PlanCard key={id} id={id} interval={interval} currency={currency} membership={membership} signedIn={!!viewer} billingOpen={mode !== "disabled"} />
          ))}
        </div>
        <p className="mt-5 text-center text-sm text-muted">
          Prices in {currency === "cad" ? "Canadian" : "US"} dollars. Sales tax is added at checkout where it applies. Cancel any time.
        </p>
      </section>

      <section className="mx-auto max-w-5xl px-5 pb-12">
        <h2 className="text-2xl font-semibold tracking-tight text-ink">Compare plans</h2>
        <div className="card mt-4 overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-line text-left">
                <th className="p-4 font-semibold text-muted">
                  <span className="sr-only">Feature</span>
                </th>
                {LISTED_TIERS.map((t) => (
                  <th key={t} scope="col" className="w-40 p-4 text-center font-semibold text-ink">
                    {TIERS[t].name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map((section) => (
                <SectionRows key={section.title} section={section} />
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 pb-20">
        <h2 className="text-2xl font-semibold tracking-tight text-ink">Questions</h2>
        <div className="mt-4 space-y-2.5">
          {FAQ.map((f) => (
            <details key={f.q} className="card group p-5">
              <summary className="cursor-pointer list-none font-semibold text-ink marker:hidden">{f.q}</summary>
              <p className="mt-2 text-[15px] leading-relaxed text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}

function Segmented({ label, options }: { label: string; options: { label: string; href: string; active: boolean }[] }) {
  return (
    <nav aria-label={label} className="inline-flex rounded-md border border-line-strong bg-surface p-1 text-sm font-semibold">
      {options.map((o) => (
        <Link
          key={o.label}
          href={o.href}
          scroll={false}
          aria-current={o.active ? "true" : undefined}
          className={`rounded px-3.5 py-1.5 transition-colors ${o.active ? "bg-ink text-surface" : "text-muted hover:text-ink"}`}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  );
}

function PlanCard({
  id,
  interval,
  currency,
  membership,
  signedIn,
  billingOpen,
}: {
  id: TierId;
  interval: BillingInterval;
  currency: Currency;
  membership: MembershipDTO | null;
  signedIn: boolean;
  billingOpen: boolean;
}) {
  const def = TIERS[id];
  const price = priceFor(id, interval, currency) ?? 0;
  const featured = id === "access";
  const previous = LISTED_TIERS[LISTED_TIERS.indexOf(id) - 1];

  return (
    <div id={id} className={`card relative flex scroll-mt-24 flex-col p-6 ${featured ? "border-brand ring-1 ring-brand" : ""}`}>
      {featured && <span className="absolute -top-3 left-6 rounded-md bg-brand px-2.5 py-1 text-xs font-semibold text-on-brand">Most popular</span>}
      <h3 className="text-lg font-semibold text-ink">{def.name}</h3>
      <p className="mt-1 text-sm text-muted">{def.tagline}</p>

      <div className="mt-5 min-h-[4.25rem]">
        {price === 0 ? (
          <>
            <div className="text-3xl font-semibold tracking-tight text-ink">Free</div>
            <div className="mt-0.5 text-sm text-muted">No card needed</div>
          </>
        ) : (
          <>
            <div className="text-3xl font-semibold tracking-tight text-ink">
              {formatMoney(interval === "annual" ? Math.round(price / 12) : price, currency)}
              <span className="text-base font-normal text-muted">/month</span>
            </div>
            <div className="mt-0.5 text-sm text-muted">
              {interval === "annual"
                ? `${formatMoney(price, currency)} a year · save ${formatMoney(annualSavings(id, currency), currency)}`
                : "Billed monthly"}
            </div>
          </>
        )}
      </div>

      <div className="mt-5">
        <PlanAction id={id} interval={interval} currency={currency} membership={membership} signedIn={signedIn} billingOpen={billingOpen} />
      </div>

      <p className="mt-6 text-xs font-semibold text-subtle">{previous ? `Everything in ${TIERS[previous].name}, plus` : "Includes"}</p>
      <ul className="mt-2.5 flex-1 space-y-2 text-sm text-ink">
        {def.highlights.map((h) => (
          <li key={h} className="flex gap-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-text" aria-hidden />
            {h}
          </li>
        ))}
      </ul>
      <p className="mt-6 border-t border-line pt-4 text-xs text-muted">{def.audience}</p>
    </div>
  );
}

function PlanAction({
  id,
  interval,
  currency,
  membership,
  signedIn,
  billingOpen,
}: {
  id: TierId;
  interval: BillingInterval;
  currency: Currency;
  membership: MembershipDTO | null;
  signedIn: boolean;
  billingOpen: boolean;
}) {
  const current = membership?.tier ?? "free";
  const sub = membership?.subscription;

  if (!signedIn) {
    return (
      <Link href="/sign-up" className={id === "access" ? "btn-primary w-full" : "btn-ghost w-full"}>
        {id === "free" ? "Join free" : `Start with ${TIERS[id].name}`}
      </Link>
    );
  }
  if (id === "free") {
    return (
      <Link href={current === "free" ? "/feed" : "/membership"} className="btn-ghost w-full">
        {current === "free" ? "Your plan" : "Manage plan"}
      </Link>
    );
  }
  if (current === id && sub?.interval === interval) {
    return (
      <Link href="/membership" className="btn-ghost w-full">
        Your plan · manage
      </Link>
    );
  }
  if (!billingOpen) {
    return (
      <button type="button" disabled className="btn-primary w-full">
        Opening soon
      </button>
    );
  }
  const label = current === id ? `Switch to ${interval === "annual" ? "yearly" : "monthly"}` : tierAtLeast(current, id) ? `Switch to ${TIERS[id].name}` : `Get ${TIERS[id].name}`;
  return (
    <ActionButton action={startMembershipAction} fields={{ tier: id, interval, currency }} className={id === "access" ? "btn-primary w-full" : "btn-ghost w-full"}>
      {label}
    </ActionButton>
  );
}

function SectionRows({ section }: { section: (typeof COMPARISON)[number] }) {
  return (
    <>
      <tr className="bg-surface-2">
        <th scope="colgroup" colSpan={LISTED_TIERS.length + 1} className="px-4 py-2 text-left text-xs font-semibold text-muted">
          {section.title}
        </th>
      </tr>
      {section.rows.map((r) => (
        <tr key={r.label} className="border-t border-line">
          <th scope="row" className="p-4 text-left font-normal text-ink">
            {r.label}
          </th>
          {LISTED_TIERS.map((t) => {
            const c = r.cells[t];
            return (
              <td key={t} className="p-4 text-center">
                {c === true ? (
                  <Check className="mx-auto h-4 w-4 text-brand-text" aria-label="Included" />
                ) : c === false ? (
                  <Minus className="mx-auto h-4 w-4 text-subtle" aria-label="Not included" />
                ) : (
                  <span className="text-xs font-medium text-ink">{c}</span>
                )}
              </td>
            );
          })}
        </tr>
      ))}
    </>
  );
}

// Plain answers. Founda sells access, preparation and introductions, never
// capital, and the page says so.
const FAQ = [
  {
    q: "Can I cancel?",
    a: "Yes, any time from your membership page. You keep your plan until the end of the period you've paid for, then you move back to Community. Your posts, connections and course progress stay.",
  },
  {
    q: "How do masterminds work?",
    a: "Each mastermind is run by a member who has done the work before. The organiser sets the price, free, one-time or monthly, and you pay them through Founda. Masterminds aren't part of a plan, so you can join one on any plan.",
  },
  {
    q: "What counts as a free mentor session?",
    a: "Any session a mentor offers for free. Founder Access includes one a month and Founder Pro four. Unused sessions don't roll over.",
  },
  {
    q: "Which currency will I pay in?",
    a: "Canadian members pay in Canadian dollars and US members in US dollars. GST/HST or US sales tax is added at checkout where it applies.",
  },
  {
    q: "Will a plan get me funded?",
    a: "No. A plan gets you mentors, courses and people who have raised before. Investment decisions are always made independently by investors.",
  },
];
