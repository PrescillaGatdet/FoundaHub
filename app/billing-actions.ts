"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import * as billing from "@/lib/data/billing";
import { Forbidden } from "@/lib/data/auth";

export type BillingState = { error?: string } | undefined;

function message(e: unknown): string {
  if (e instanceof Forbidden) return e.message;
  console.error("billing action failed", e);
  return "Something went wrong on our side. Nothing was charged; please try again.";
}

/** Plan checkout. Redirects to Stripe (or straight back in preview mode). */
export async function startMembershipAction(_: BillingState, form: FormData): Promise<BillingState> {
  let url: string;
  try {
    ({ url } = await billing.startMembershipCheckout({
      tier: String(form.get("tier") ?? ""),
      interval: String(form.get("interval") ?? ""),
      currency: String(form.get("currency") ?? ""),
    }));
  } catch (e) {
    return { error: message(e) };
  }
  redirect(url);
}

export async function openBillingPortalAction(_: BillingState): Promise<BillingState> {
  let url: string;
  try {
    ({ url } = await billing.openBillingPortal());
  } catch (e) {
    return { error: message(e) };
  }
  redirect(url);
}

export async function previewCancelAction(_: BillingState, form: FormData): Promise<BillingState> {
  try {
    await billing.setPreviewCancel(form.get("cancel") === "1");
  } catch (e) {
    return { error: e instanceof Error ? e.message : message(e) };
  }
  revalidatePath("/membership");
  return undefined;
}
