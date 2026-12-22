"use server";

import { revalidatePath } from "next/cache";
import { ZodError } from "zod";
import { completeUpload, requestUpload, setProfileImage, UploadRejected } from "@/lib/data/uploads";

type Result<T> = ({ ok: true } & T) | { ok: false; error: string };

function failure(e: unknown): { ok: false; error: string } {
  if (e instanceof UploadRejected) return { ok: false, error: e.message };
  if (e instanceof ZodError) return { ok: false, error: "That file can't be uploaded." };
  throw e;
}

export async function requestUploadAction(input: {
  purpose: string;
  contentType: string;
  size: number;
}): Promise<Result<{ uploadId: string; url: string; headers: Record<string, string> }>> {
  try {
    return { ok: true, ...(await requestUpload(input)) };
  } catch (e) {
    return failure(e);
  }
}

export async function completeUploadAction(uploadId: string): Promise<Result<{ uploadId: string; url: string }>> {
  try {
    return { ok: true, ...(await completeUpload(uploadId)) };
  } catch (e) {
    return failure(e);
  }
}

export async function setProfileImageAction(kind: "avatar" | "cover", uploadId: string | null): Promise<Result<{ url: string | null }>> {
  try {
    const res = await setProfileImage(kind, uploadId);
    revalidatePath("/", "layout");
    return { ok: true, ...res };
  } catch (e) {
    return failure(e);
  }
}
