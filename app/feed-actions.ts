"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import * as feed from "@/lib/data/feed";

export type ComposerState = { error?: string; ok?: number } | undefined;

function message(e: unknown) {
  if (e instanceof ZodError) return e.issues[0]?.message ?? "Check your post and try again.";
  if (e instanceof feed.InvalidInput) return e.message;
  throw e;
}

export async function createPostAction(_: ComposerState, form: FormData): Promise<ComposerState> {
  try {
    await feed.createPost({
      body: form.get("body"),
      videoUrl: (form.get("videoUrl") as string | null) || undefined,
      uploadId: (form.get("uploadId") as string | null) || undefined,
      isUpdate: form.get("kind") === "update",
      shipped: (form.get("shipped") as string | null) || undefined,
      metric: (form.get("metric") as string | null) || undefined,
      ask: (form.get("ask") as string | null) || undefined,
    });
  } catch (e) {
    return { error: message(e) };
  }
  revalidatePath("/feed");
  return { ok: Date.now() };
}

export async function toggleLikeAction(postId: string) {
  return feed.toggleLike(postId);
}

export async function addCommentAction(postId: string, body: string) {
  try {
    return { comment: await feed.addComment({ postId, body }) };
  } catch (e) {
    return { error: message(e) };
  }
}

export async function loadCommentsAction(postId: string) {
  return feed.getPostComments(postId);
}

export async function deletePostAction(postId: string) {
  await feed.deletePost(postId);
  revalidatePath("/feed");
}
