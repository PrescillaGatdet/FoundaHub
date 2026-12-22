import { handleStripeEvent } from "@/lib/data/billing";
import { verifyWebhook } from "@/lib/stripe";

// Stripe calls this for payments, subscription changes and organiser payout
// accounts. The signature is checked against the raw body before anything is
// read from it; access is granted only from here.
export async function POST(request: Request) {
  const payload = await request.text();
  let event;
  try {
    event = await verifyWebhook(payload, request.headers.get("stripe-signature"));
  } catch {
    return new Response("Invalid signature", { status: 400 });
  }
  try {
    await handleStripeEvent(event);
  } catch (e) {
    console.error("stripe webhook failed", event.type, event.id, e);
    return new Response("Handler error", { status: 500 });
  }
  return new Response("ok");
}
