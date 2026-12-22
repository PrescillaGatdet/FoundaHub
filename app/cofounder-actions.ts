"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { Forbidden } from "@/lib/data/auth";
import { requestIntro, respondToIntro, saveListing, setListingActive } from "@/lib/data/cofounders";

export type FormState = { error?: string; ok?: number } | undefined;

function failure(e: unknown): FormState {
  if (e instanceof ZodError) return { error: e.issues[0]?.message ?? "Check the form and try again." };
  if (e instanceof Forbidden) return { error: e.message };
  throw e;
}

export async function saveListingAction(_: FormState, form: FormData): Promise<FormState> {
  try {
    await saveListing({
      headline: form.get("headline"),
      about: form.get("about"),
      bring: form.get("bring"),
      seeking: form.get("seeking"),
      skills: form.get("skills") ?? "",
      industries: form.get("industries") ?? "",
      stage: form.get("stage"),
      commitment: form.get("commitment"),
      equity: form.get("equity"),
      location: form.get("location") ?? "",
      remoteOk: form.get("remoteOk") === "on",
    });
  } catch (e) {
    return failure(e);
  }
  revalidatePath("/cofounders");
  return { ok: Date.now() };
}

export async function setListingActiveAction(isActive: boolean) {
  await setListingActive(isActive);
  revalidatePath("/cofounders");
}

export async function requestIntroAction(_: FormState, form: FormData): Promise<FormState> {
  try {
    await requestIntro({ slug: form.get("slug"), message: form.get("message") });
  } catch (e) {
    return failure(e);
  }
  revalidatePath("/cofounders");
  return { ok: Date.now() };
}

export async function respondToIntroAction(form: FormData) {
  await respondToIntro(String(form.get("id") ?? ""), form.get("accept") === "yes");
  revalidatePath("/cofounders");
}
