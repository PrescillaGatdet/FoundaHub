"use client";

import { completeUploadAction, requestUploadAction } from "@/app/upload-actions";
import { MAX_VIDEO_SECONDS, UPLOAD_RULES, formatBytes, type UploadPurpose } from "@/lib/uploads/rules";

export type UploadedFile = { uploadId: string; url: string };

/**
 * Prepares a photo before upload: scales it down to the purpose's size and
 * re-encodes it, which also strips EXIF metadata (including GPS location from
 * phone cameras). GIFs are left as they are so animation survives.
 */
async function preparePhoto(file: File, maxDimension: number): Promise<Blob> {
  if (file.type === "image/gif") return file;
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.86));
  if (blob && blob.type === "image/webp") return blob;
  return (await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86))) ?? file;
}

function videoDuration(file: File): Promise<number> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const v = document.createElement("video");
    v.preload = "metadata";
    v.onloadedmetadata = () => {
      URL.revokeObjectURL(url);
      resolve(v.duration);
    };
    v.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(Number.NaN);
    };
    v.src = url;
  });
}

/** PUT with progress (fetch can't report upload progress). */
function put(url: string, headers: Record<string, string>, body: Blob, onProgress?: (fraction: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    for (const [k, v] of Object.entries(headers)) xhr.setRequestHeader(k, v);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress?.(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Upload failed (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("Upload failed. Check your connection and try again."));
    xhr.send(body);
  });
}

export class UploadError extends Error {}

/** Checks, prepares and uploads one file. Throws UploadError with a message for people. */
export async function uploadFile(file: File, purpose: UploadPurpose, onProgress?: (fraction: number) => void): Promise<UploadedFile> {
  const rule = UPLOAD_RULES[purpose];
  if (!rule.types[file.type]) {
    throw new UploadError(`That file type isn't supported for a ${rule.label}.`);
  }

  let body: Blob = file;
  if (purpose === "post_video") {
    const seconds = await videoDuration(file);
    if (Number.isFinite(seconds) && seconds > MAX_VIDEO_SECONDS) {
      throw new UploadError(`Videos can be up to ${MAX_VIDEO_SECONDS / 60} minutes long.`);
    }
  } else if (rule.maxDimension) {
    body = await preparePhoto(file, rule.maxDimension);
  }
  if (body.size > rule.maxBytes) throw new UploadError(`A ${rule.label} can be at most ${formatBytes(rule.maxBytes)}.`);

  const contentType = body.type || file.type;
  const req = await requestUploadAction({ purpose, contentType, size: body.size });
  if (!req.ok) throw new UploadError(req.error);
  await put(req.url, req.headers, body, onProgress);
  const done = await completeUploadAction(req.uploadId);
  if (!done.ok) throw new UploadError(done.error);
  return { uploadId: done.uploadId, url: done.url };
}
