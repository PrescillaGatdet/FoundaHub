import Link from "next/link";
import { Check } from "lucide-react";
import { getMyMembership } from "@/lib/data/membership";
import { openBillingPortalAction, previewCancelAction } from "@/app/billing-actions";
import { ActionButton } from "@/components/billing/ActionButton";
import { TierBadge } from "@/components/Tier";
import { TIERS, priceFor } from "@/lib/membership/tiers";
import { formatMoney } from "@/lib/money";

export const dynamic = "force-dynamic";
export const metadata = { title: "Membership" };

export default async function MembershipPage({ searchParams }: { searchParams: Promise<{ checkout?: string }> }) {
  const { checkout } = await searchParams;
  const m = await getMyMembership();
  const def = TIERS[m.tier];
  const sub = m.subscription;
  const active = sub && m.tier !== "free";
  const lapsed = sub && m.tier === "free";
  const dateFmt = new Intl.DateTimeFormat("en-CA", { month: "long", day: "numeric", year: "numeric" });

  return (
    <div className="max-w-[720px] space-y-3">
      <header className="pb-1">
        <h1 className="text-xl font-semibold tracking-tight text-ink">Membership</h1>
        <p className="mt-1 text-sm text-muted">Your plan, what it includes, and billing.</p>
      </header>

      {checkout === "success" && (
        <p role="status" className="rounded-md bg-success-soft px-4 py-3 text-sm text-success">
          {active
            ? `You're on ${def.name}. Everything in your plan is unlocked.`
            : "Payment received. Your plan switches on as soon as Stripe confirms it, usually within a few seconds. Refresh this page in a moment."}
        </p>
      )}

      <section className="card p-5 sm:p-6" aria-labelledby="plan">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Current plan</p>
            <div className="mt-1 flex items-center gap-2">
              <h2 id="plan" className="text-lg font-semibold text-ink">
                {def.name}
              </h2>
              <TierBadge tier={m.tier} />
            </div>
            <p className="mt-1 text-sm text-muted">{def.tagline}</p>

            {active && (
              <p className="mt-3 text-sm text-muted">
                {formatMoney(priceFor(sub.tier, sub.interval, sub.currency) ?? 0, sub.currency)} a {sub.interval === "annual" ? "year" : "month"} ·{" "}
                {sub.cancelAtPeriodEnd ? "ends" : "renews"} on <span className="font-semibold text-ink">{dateFmt.format(sub.currentPeriodEnd)}</span>
                {sub.provider === "preview" && <span className="ml-2 rounded bg-warning-soft px-1.5 py-0.5 text-xs text-warning">Test mode, no charge</span>}
              </p>
            )}
            {sub?.status === "past_due" && (
              <p className="mt-3 rounded-md bg-danger-soft px-3 py-2 text-sm text-danger">
                Your last payment didn&apos;t go through. Update your card to get your {TIERS[sub.tier].name} plan back.
              </p>
            )}
            {lapsed && sub.status !== "past_due" && (
              <p className="mt-3 text-sm text-muted">
                Your {TIERS[sub.tier].name} plan ended on {dateFmt.format(sub.currentPeriodEnd)}. Your posts, connections and course progress are all still here.
              </p>
            )}
          </div>

          <div className="flex w-full flex-col gap-2 sm:w-52">
            <Link href="/pricing" className={m.tier === "free" ? "btn-primary w-full" : "btn-ghost w-full"}>
              {m.tier === "free" ? "See plans" : "Change plan"}
            </Link>
            {sub?.provider === "stripe" && (
              <ActionButton action={openBillingPortalAction} className="btn-ghost w-full">
                Billing and invoices
              </ActionButton>
            )}
            {sub?.provider === "preview" && active && (
              <ActionButton action={previewCancelAction} fields={{ cancel: sub.cancelAtPeriodEnd ? "0" : "1" }} className="btn-quiet w-full">
                {sub.cancelAtPeriodEnd ? "Keep my plan" : "Cancel at end of period"}
              </ActionButton>
            )}
          </div>
        </div>

        <div className="mt-6 border-t border-line pt-5">
          <h3 className="text-sm font-semibold text-ink">This month</h3>
          <Usage label="Free mentor sessions" used={m.usage.freeSessionsThisMonth} limit={m.usage.freeSessionsLimit} />
        </div>
      </section>

      <section className="card p-5 sm:p-6" aria-labelledby="included">
        <h2 id="included" className="section-title">
          Included in {def.name}
        </h2>
        <ul className="mt-3 grid gap-2 text-sm text-ink sm:grid-cols-2">
          {[...(m.tier === "free" ? [] : TIERS.free.highlights.slice(0, 2)), ...def.highlights].map((h) => (
            <li key={h} className="flex gap-2.5">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-text" aria-hidden />
              {h}
            </li>
          ))}
        </ul>
        {sub?.provider === "stripe" && (
          <p className="mt-4 border-t border-line pt-4 text-xs text-muted">
            Change plan, update your card, cancel, or download invoices from Billing and invoices. Payments are handled by Stripe; Founda never sees your card number.
          </p>
        )}
      </section>
    </div>
  );
}

function Usage({ label, used, limit }: { label: string; used: number; limit: number | null }) {
  const pct = limit ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  return (
    <div className="mt-3">
      <div className="flex justify-between text-sm">
        <span className="text-muted">{label}</span>
        <span className="font-medium text-ink">{limit === null ? `${used} · unlimited` : limit === 0 ? "Not included" : `${used} of ${limit}`}</span>
      </div>
      {limit !== null && limit > 0 && (
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-3">
          <div className={`h-full rounded-full ${pct >= 100 ? "bg-warning" : "bg-brand"}`} style={{ width: `${pct}%` }} />
        </div>
      )}
    </div>
  );
}
