"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import { Forbidden, Unauthorized } from "@/lib/data/auth";
import {
  BlogRuleError,
  deleteStory,
  publishPost,
  saveStory,
  sendBackPost,
  submitStory,
  unpublishPost,
  withdrawStory,
} from "@/lib/data/blog";
import { UploadRejected } from "@/lib/data/uploads";

export type StoryFormState = { error?: string; ok?: number; id?: string } | undefined;
export type NoteFormState = { error?: string; ok?: number } | undefined;

function failure(e: unknown): { error: string } {
  if (e instanceof ZodError) return { error: e.issues[0]?.message ?? "Check the form and try again." };
  if (e instanceof BlogRuleError || e instanceof Forbidden || e instanceof Unauthorized || e instanceof UploadRejected) return { error: e.message };
  throw e;
}

function revalidateBlog(slug?: string) {
  revalidatePath("/blog");
  if (slug) revalidatePath(`/blog/${slug}`);
  revalidatePath("/stories");
  revalidatePath("/admin/blog");
  revalidatePath("/sitemap.xml");
}

/**
 * The editor's single action. The clicked button's `intent` decides what
 * happens after the save: stay (save), send for review (submit) or go live
 * (publish, staff only — the data layer checks).
 */
export async function saveStoryAction(_: StoryFormState, form: FormData): Promise<StoryFormState> {
  const intent = String(form.get("intent") ?? "save");
  const existingId = String(form.get("id") ?? "") || undefined;
  let id: string;
  let slug: string | undefined;
  try {
    ({ id } = await saveStory({
      id: existingId,
      title: form.get("title"),
      excerpt: form.get("excerpt") ?? "",
      body: form.get("body") ?? "",
      coverUploadId: String(form.get("coverUploadId") ?? "") || undefined,
      removeCover: form.get("removeCover") === "1",
      tagIds: form.getAll("tagIds").map(String),
    }));
    if (intent === "submit") await submitStory(id);
    if (intent === "publish") ({ slug } = await publishPost(id));
  } catch (e) {
    return failure(e);
  }
  revalidateBlog(slug);
  if (intent === "submit") redirect("/stories?sent=1");
  if (intent === "publish" && slug) redirect(`/blog/${slug}`);
  if (!existingId) redirect(`/stories/${id}/edit?saved=1`);
  return { ok: Date.now(), id };
}

export async function withdrawStoryAction(form: FormData) {
  const id = String(form.get("id") ?? "");
  await withdrawStory(id);
  revalidateBlog();
  redirect(`/stories/${id}/edit`);
}

export async function deleteStoryAction(form: FormData) {
  await deleteStory(String(form.get("id") ?? ""));
  revalidateBlog();
  redirect("/stories");
}

export async function publishPostAction(_: NoteFormState, form: FormData): Promise<NoteFormState> {
  let slug: string;
  try {
    ({ slug } = await publishPost(String(form.get("id") ?? "")));
  } catch (e) {
    return failure(e);
  }
  revalidateBlog(slug);
  return { ok: Date.now() };
}

export async function unpublishPostAction(_: NoteFormState, form: FormData): Promise<NoteFormState> {
  try {
    await unpublishPost(String(form.get("id") ?? ""));
  } catch (e) {
    return failure(e);
  }
  revalidateBlog();
  return { ok: Date.now() };
}

export async function sendBackAction(_: NoteFormState, form: FormData): Promise<NoteFormState> {
  try {
    await sendBackPost({ id: form.get("id"), note: form.get("note") });
  } catch (e) {
    return failure(e);
  }
  revalidateBlog();
  return { ok: Date.now() };
}
