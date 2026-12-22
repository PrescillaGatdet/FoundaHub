"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { Forbidden, UpgradeRequired } from "@/lib/data/auth";
import * as advisors from "@/lib/data/advisors";
import type { TierId } from "@/lib/membership/tiers";

// Mentorship actions. Thin on purpose: parse the form, call the DAL (which
// authenticates and checks who may do what), revalidate. Failures come back
// as state for `useActionState` so the member reads the actual reason — a
// thrown message would be replaced by a generic digest in production.

export type MentorFormState = { error?: string; needs?: TierId; ok?: number } | undefined;

function failure(e: unknown): MentorFormState {
  if (e instanceof ZodError) return { error: e.issues[0]?.message ?? "Check the form and try again." };
  if (e instanceof UpgradeRequired) return { error: e.message, needs: e.needs };
  if (e instanceof Forbidden) return { error: e.message };
  throw e;
}

const str = (form: FormData, key: string) => String(form.get(key) ?? "");

function refresh() {
  revalidatePath("/bookings");
  revalidatePath("/mentors", "layout");
  revalidatePath("/dashboard");
}

export async function bookSessionAction(_: MentorFormState, form: FormData): Promise<MentorFormState> {
  try {
    await advisors.createBooking({
      offeringId: form.get("offeringId"),
      slotId: form.get("slotId"),
      note: form.get("note") ?? undefined,
    });
  } catch (e) {
    return failure(e);
  }
  refresh();
  redirect("/bookings?requested=1");
}

export async function cancelBookingAction(_: MentorFormState, form: FormData): Promise<MentorFormState> {
  try {
    await advisors.cancelBooking(str(form, "bookingId"));
  } catch (e) {
    return failure(e);
  }
  refresh();
  return { ok: Date.now() };
}

/** One form, two buttons: `decision=confirm` or `decision=decline`. */
export async function respondToBookingAction(_: MentorFormState, form: FormData): Promise<MentorFormState> {
  try {
    if (str(form, "decision") === "confirm") {
      await advisors.confirmBooking({ bookingId: str(form, "bookingId"), meetingUrl: form.get("meetingUrl") ?? undefined });
    } else {
      await advisors.declineBooking(str(form, "bookingId"));
    }
  } catch (e) {
    return failure(e);
  }
  refresh();
  return { ok: Date.now() };
}

export async function completeBookingAction(_: MentorFormState, form: FormData): Promise<MentorFormState> {
  try {
    await advisors.completeBooking({ bookingId: str(form, "bookingId"), outcome: str(form, "outcome") });
  } catch (e) {
    return failure(e);
  }
  refresh();
  return { ok: Date.now() };
}

export async function createReviewAction(_: MentorFormState, form: FormData): Promise<MentorFormState> {
  try {
    await advisors.createReview({ bookingId: form.get("bookingId"), rating: form.get("rating"), body: form.get("body") });
  } catch (e) {
    return failure(e);
  }
  refresh();
  return { ok: Date.now() };
}
