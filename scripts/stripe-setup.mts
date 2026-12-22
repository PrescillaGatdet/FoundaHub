// Creates Founda's plans in Stripe: one product per paid plan and a price per
// interval and currency, found later by lookup key (founda_<tier>_<interval>_<currency>).
// Also sets up the customer billing portal so members can switch plans,
// update cards and cancel. Safe to run again: existing prices are left alone.
//
//   STRIPE_SECRET_KEY=sk_test_… npx tsx scripts/stripe-setup.mts
//
// Changing a price: update lib/membership/tiers.ts, then run with --replace to
// create the new price and move the lookup key onto it (existing subscribers
// keep their old price until they change plan).

import Stripe from "stripe";
import { TIERS, LISTED_TIERS, lookupKey } from "../lib/membership/tiers";

const key = process.env.STRIPE_SECRET_KEY;
if (!key) {
  console.error("Set STRIPE_SECRET_KEY first (use a test key: sk_test_…).");
  process.exit(1);
}
const replace = process.argv.includes("--replace");
const stripe = new Stripe(key, {
  ...(process.env.STRIPE_API_HOST
    ? { host: process.env.STRIPE_API_HOST, port: process.env.STRIPE_API_PORT ?? "12111", protocol: "http" as const }
    : {}),
});

const portalPrices: { product: string; prices: string[] }[] = [];

for (const tier of LISTED_TIERS) {
  const def = TIERS[tier];
  if (!def.prices || def.motion !== "self_serve") continue;

  const existing = await stripe.products.search({ query: `metadata['founda_tier']:'${tier}'` }).catch(() => ({ data: [] as Stripe.Product[] }));
  const product =
    existing.data[0] ??
    (await stripe.products.create({ name: `Founda ${def.name}`, description: def.tagline, metadata: { founda_tier: tier } }));

  const ids: string[] = [];
  for (const currency of ["usd", "cad"] as const) {
    for (const interval of ["monthly", "annual"] as const) {
      const lookup = lookupKey(tier, interval, currency);
      const amount = def.prices[currency][interval];
      const { data } = await stripe.prices.list({ lookup_keys: [lookup], limit: 1 });
      const found = data[0];
      if (found && found.unit_amount === amount && !replace) {
        ids.push(found.id);
        console.log(`ok      ${lookup}  ${found.id}`);
        continue;
      }
      const price = await stripe.prices.create({
        product: product.id,
        currency,
        unit_amount: amount,
        recurring: { interval: interval === "annual" ? "year" : "month" },
        lookup_key: lookup,
        transfer_lookup_key: true,
        tax_behavior: "exclusive",
        metadata: { founda_tier: tier, interval },
      });
      ids.push(price.id);
      console.log(`${found ? "replace" : "create "} ${lookup}  ${price.id}`);
    }
  }
  portalPrices.push({ product: product.id, prices: ids });
}

const portalConfig = {
  business_profile: { headline: "Manage your Founda membership" },
  features: {
    customer_update: { enabled: true, allowed_updates: ["email", "address", "tax_id"] },
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_cancel: { enabled: true, mode: "at_period_end", cancellation_reason: { enabled: true, options: ["too_expensive", "missing_features", "unused", "other"] } },
    subscription_update: {
      enabled: true,
      default_allowed_updates: ["price"],
      proration_behavior: "create_prorations",
      products: portalPrices,
    },
  },
  default_return_url: process.env.NEXT_PUBLIC_SITE_URL ? `${process.env.NEXT_PUBLIC_SITE_URL}/membership` : undefined,
} satisfies Stripe.BillingPortal.ConfigurationCreateParams;

// The app opens the portal with STRIPE_PORTAL_CONFIGURATION; update it in place
// when it's set, otherwise create one and print its id to put in the env.
const existingConfig = process.env.STRIPE_PORTAL_CONFIGURATION;
const config = existingConfig
  ? await stripe.billingPortal.configurations.update(existingConfig, portalConfig)
  : await stripe.billingPortal.configurations.create(portalConfig);
console.log(`billing portal ${existingConfig ? "updated" : "created"}: STRIPE_PORTAL_CONFIGURATION=${config.id}`);
