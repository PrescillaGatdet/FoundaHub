import "server-only";

import Stripe from "stripe";
import { headers } from "next/headers";

// One Stripe client per process. The SDK's fetch client works on Node and on
// Cloudflare Workers alike, and webhook signatures are checked with Web Crypto
// so the same code runs in both places.
//
// STRIPE_API_HOST / _PORT / _PROTOCOL exist only to point tests at a local
// stripe-mock; production leaves them unset.

let client: Stripe | null = null;

export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set.");
  client ??= new Stripe(key, {
    httpClient: Stripe.createFetchHttpClient(),
    maxNetworkRetries: 2,
    appInfo: { name: "Founda" },
    ...(process.env.STRIPE_API_HOST
      ? {
          host: process.env.STRIPE_API_HOST,
          port: process.env.STRIPE_API_PORT ?? "12111",
          protocol: process.env.STRIPE_API_PROTOCOL === "https" ? "https" : "http",
        }
      : {}),
  });
  return client;
}

const crypto = Stripe.createSubtleCryptoProvider();

/** Verifies a webhook delivery and returns the event. Throws on a bad signature. */
export async function verifyWebhook(payload: string, signature: string | null): Promise<Stripe.Event> {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) throw new Error("STRIPE_WEBHOOK_SECRET is not set.");
  if (!signature) throw new Error("Missing Stripe-Signature header.");
  return Stripe.webhooks.constructEventAsync(payload, signature, secret, undefined, crypto);
}

/** Stripe Tax is switched on once tax registrations exist in the dashboard. */
export function taxEnabled() {
  return process.env.STRIPE_TAX === "on";
}

export async function siteUrl(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}
