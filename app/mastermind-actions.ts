"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import * as groups from "@/lib/data/groups";
import * as billing from "@/lib/data/billing";
import { Forbidden } from "@/lib/data/auth";

export type FormState = { error?: string; notice?: string; ok?: number } | undefined;

function message(e: unknown): string {
  if (e instanceof ZodError) return e.issues[0]?.message ?? "Check the form and try again.";
  if (e instanceof Forbidden) return e.message;
  console.error("mastermind action failed", e);
  return "Something went wrong on our side. Please try again.";
}

const str = (form: FormData, key: string) => String(form.get(key) ?? "");
const refresh = (slug: string) => {
  revalidatePath(`/groups/${slug}`);
  revalidatePath("/groups");
};

/** Join: free joins now, request-only records a request, paid goes to checkout. */
export async function joinMastermindAction(_: FormState, form: FormData): Promise<FormState> {
  const slug = str(form, "slug");
  let url: string | null = null;
  try {
    const outcome = await groups.joinGroup(slug, str(form, "note"));
    if (outcome === "checkout") url = (await billing.startMastermindCheckout(slug)).url;
    else {
      refresh(slug);
      return outcome === "requested" ? { notice: "Request sent. You'll get a notification when the organiser answers." } : { ok: Date.now() };
    }
  } catch (e) {
    return { error: message(e) };
  }
  redirect(url);
}

export async function leaveMastermindAction(_: FormState, form: FormData): Promise<FormState> {
  const slug = str(form, "slug");
  try {
    const result = await groups.leaveGroup(slug);
    refresh(slug);
    return result === "ends_at_period_end"
      ? { notice: "Your subscription is cancelled. You keep access until the end of the month you've paid for." }
      : { ok: Date.now() };
  } catch (e) {
    return { error: message(e) };
  }
}

export async function respondToRequestAction(_: FormState, form: FormData): Promise<FormState> {
  const slug = str(form, "slug");
  try {
    await groups.respondToJoinRequest(slug, str(form, "member"), form.get("decision") === "approve");
  } catch (e) {
    return { error: message(e) };
  }
  revalidatePath(`/groups/${slug}/manage`);
  return { ok: Date.now() };
}

export async function createPostAction(_: FormState, form: FormData): Promise<FormState> {
  const slug = str(form, "slug");
  try {
    await groups.createGroupPost({ groupSlug: slug, title: str(form, "title"), body: str(form, "body") });
  } catch (e) {
    return { error: message(e) };
  }
  revalidatePath(`/groups/${slug}`);
  return { ok: Date.now() };
}

export async function createCommentAction(_: FormState, form: FormData): Promise<FormState> {
  const slug = str(form, "slug");
  try {
    await groups.createGroupComment({ groupSlug: slug, postId: str(form, "postId"), body: str(form, "body") });
  } catch (e) {
    return { error: message(e) };
  }
  revalidatePath(`/groups/${slug}`);
  return { ok: Date.now() };
}

export async function deletePostAction(slug: string, postId: string) {
  await groups.deleteGroupPost({ groupSlug: slug, postId });
  revalidatePath(`/groups/${slug}`);
}

export async function pinPostAction(slug: string, postId: string, pinned: boolean) {
  await groups.setPinned({ groupSlug: slug, postId, pinned });
  revalidatePath(`/groups/${slug}`);
}

function mastermindFields(form: FormData) {
  return {
    title: str(form, "title"),
    description: str(form, "description"),
    industry: str(form, "industry"),
    pricing: str(form, "pricing"),
    price: form.get("price") ? str(form, "price") : undefined,
    currency: str(form, "currency"),
    joinMode: str(form, "joinMode"),
    memberLimit: str(form, "memberLimit"),
    coverUploadId: str(form, "coverUploadId") || undefined,
  };
}

export async function createMastermindAction(_: FormState, form: FormData): Promise<FormState> {
  let slug: string;
  try {
    ({ slug } = await groups.createMastermind(mastermindFields(form)));
  } catch (e) {
    return { error: message(e) };
  }
  redirect(`/groups/${slug}/manage?submitted=1`);
}

export async function updateMastermindAction(_: FormState, form: FormData): Promise<FormState> {
  const slug = str(form, "slug");
  try {
    await groups.updateMastermind(slug, mastermindFields(form));
  } catch (e) {
    return { error: message(e) };
  }
  revalidatePath(`/groups/${slug}`);
  revalidatePath(`/groups/${slug}/manage`);
  return { ok: Date.now(), notice: "Saved." };
}

export async function startPayoutSetupAction(_: FormState, form: FormData): Promise<FormState> {
  let url: string;
  try {
    ({ url } = await billing.startPayoutSetup(str(form, "country")));
  } catch (e) {
    return { error: message(e) };
  }
  redirect(url);
}

export async function payoutDashboardAction(_: FormState): Promise<FormState> {
  let url: string;
  try {
    ({ url } = await billing.payoutDashboardLink());
  } catch (e) {
    return { error: message(e) };
  }
  redirect(url);
}

export async function reviewMastermindAction(_: FormState, form: FormData): Promise<FormState> {
  try {
    await groups.reviewMastermind({
      id: str(form, "id"),
      decision: str(form, "decision"),
      note: str(form, "note") || undefined,
      feePercent: form.get("feePercent") ? str(form, "feePercent") : undefined,
    });
  } catch (e) {
    return { error: message(e) };
  }
  revalidatePath("/admin/masterminds");
  revalidatePath("/groups");
  return { ok: Date.now() };
}
