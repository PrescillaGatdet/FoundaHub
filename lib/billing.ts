import "server-only";

// Billing seam. Exactly one question gets answered here: "may we grant a paid
// tier right now, and how?"
//
//   preview  — dev/staging only. Activates the subscription with no charge so
//              the whole membership flow can be exercised end to end.
//   stripe   — production. Checkout Session + webhook (§4.4). Not wired yet.
//   disabled — the safe default in production until Stripe is configured.
//
// The failure mode this guards against is shipping preview to production and
// handing out Elite for free. So preview requires BOTH a non-production build
// and no explicit override — and production can only reach it if someone types
// BILLING_MODE=preview on purpose (e.g. a staging deploy built in prod mode).

export type BillingMode = "preview" | "stripe" | "disabled";

export function billingMode(): BillingMode {
  const explicit = process.env.BILLING_MODE;
  if (explicit === "preview" || explicit === "stripe" || explicit === "disabled") {
    if (explicit === "stripe" && !process.env.STRIPE_SECRET_KEY) return "disabled";
    return explicit;
  }
  return process.env.NODE_ENV === "production" ? "disabled" : "preview";
}
