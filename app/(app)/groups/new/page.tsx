import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/data/auth";
import { INDUSTRIES } from "@/lib/data/groups";
import { refreshPayoutStatus } from "@/lib/data/billing";
import { billingMode } from "@/lib/billing";
import { MastermindForm, PayoutSetup } from "@/components/masterminds/MastermindForms";

export const dynamic = "force-dynamic";
export const metadata = { title: "Start a mastermind" };

export default async function NewMastermindPage({ searchParams }: { searchParams: Promise<{ payouts?: string }> }) {
  const { payouts } = await searchParams;
  const user = await requireUser();
  // Coming back from Stripe onboarding: ask Stripe rather than wait for the webhook.
  const ready = payouts === "returned" ? await refreshPayoutStatus() : (await prisma.user.findUniqueOrThrow({ where: { id: user.id }, select: { payoutsReady: true } })).payoutsReady;
  const mode = billingMode();

  return (
    <div className="max-w-[680px] space-y-3">
      <Link href="/groups" className="text-sm font-medium text-muted hover:text-ink">
        ← All masterminds
      </Link>
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Start a mastermind</h1>
        <p className="mt-1 text-sm text-muted">
          Run a small group for founders a few steps behind you. You set the price and who gets in. The Founda team reviews every new mastermind before it&apos;s listed, usually within two business days.
        </p>
      </header>

      <section className="card p-5 sm:p-6" aria-labelledby="payouts">
        <h2 id="payouts" className="section-title">
          Payouts
        </h2>
        <p className="mb-3 mt-0.5 text-sm text-muted">Only needed for a paid mastermind. Free ones can skip this.</p>
        {payouts === "returned" && !ready && (
          <p className="mb-3 rounded-md bg-warning-soft px-3 py-2 text-sm text-warning">Stripe still needs a few details. Pick up where you left off below.</p>
        )}
        <PayoutSetup ready={ready} onStripe={mode === "stripe"} />
        {mode === "preview" && !ready && <p className="mt-2 text-xs text-subtle">Test mode: this marks payouts as set up without going to Stripe.</p>}
      </section>

      <section className="card p-5 sm:p-6" aria-labelledby="details">
        <h2 id="details" className="section-title mb-4">
          Details
        </h2>
        <MastermindForm industries={INDUSTRIES} payoutsReady={ready} />
      </section>
    </div>
  );
}
