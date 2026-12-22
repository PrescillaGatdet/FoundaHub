"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { setMarketingOptIn, updateMyProfile } from "@/lib/data/people";

export type SettingsState = { error?: string; saved?: number } | undefined;

export async function saveProfileAction(_: SettingsState, form: FormData): Promise<SettingsState> {
  try {
    const { slug } = await updateMyProfile({
      name: form.get("name"),
      headline: form.get("headline") ?? "",
      company: form.get("company") ?? "",
      location: form.get("location") ?? "",
      website: form.get("website") ?? "",
      bio: form.get("bio") ?? "",
      timezone: form.get("timezone"),
    });
    revalidatePath(`/people/${slug}`);
    revalidatePath("/", "layout");
    return { saved: Date.now() };
  } catch (e) {
    if (e instanceof ZodError) return { error: e.issues[0]?.message ?? "Check the form and try again." };
    throw e;
  }
}

export async function saveEmailPrefsAction(_: SettingsState, form: FormData): Promise<SettingsState> {
  await setMarketingOptIn(form.get("marketing") === "on");
  revalidatePath("/settings");
  return { saved: Date.now() };
}
