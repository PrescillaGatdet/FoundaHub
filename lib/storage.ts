import "server-only";

import { AwsClient } from "aws4fetch";

// Object storage over the S3 protocol: Cloudflare R2 in production, Supabase
// Storage locally. Browsers upload straight to the bucket with a short-lived
// signed URL; the server never streams file bytes.

function config() {
  const endpoint = process.env.STORAGE_ENDPOINT;
  const bucket = process.env.STORAGE_BUCKET;
  const accessKeyId = process.env.STORAGE_ACCESS_KEY_ID;
  const secretAccessKey = process.env.STORAGE_SECRET_ACCESS_KEY;
  const publicUrl = process.env.STORAGE_PUBLIC_URL;
  if (!endpoint || !bucket || !accessKeyId || !secretAccessKey || !publicUrl) {
    throw new Error("File storage is not configured (STORAGE_* environment variables).");
  }
  return {
    endpoint: endpoint.replace(/\/$/, ""),
    bucket,
    publicUrl: publicUrl.replace(/\/$/, ""),
    client: new AwsClient({
      accessKeyId,
      secretAccessKey,
      service: "s3",
      region: process.env.STORAGE_REGION || "auto",
    }),
  };
}

const encodeKey = (key: string) => key.split("/").map(encodeURIComponent).join("/");

function objectUrl(key: string) {
  const c = config();
  return { c, url: `${c.endpoint}/${c.bucket}/${encodeKey(key)}` };
}

export function publicUrlFor(key: string) {
  return `${config().publicUrl}/${encodeKey(key)}`;
}

/** True when `url` points into our own bucket (so it can be shown or deleted). */
export function keyFromPublicUrl(url: string): string | null {
  const base = `${config().publicUrl}/`;
  return url.startsWith(base) ? decodeURIComponent(url.slice(base.length)) : null;
}

/**
 * A URL the browser can PUT one file to for the next few minutes. The content
 * type and exact byte length are part of the signature, so the upload is
 * rejected if either differs from what the server approved.
 */
export async function presignUpload(key: string, contentType: string, size: number, expiresSeconds = 600) {
  const { c, url } = objectUrl(key);
  const signed = await c.client.sign(
    new Request(`${url}?X-Amz-Expires=${expiresSeconds}`, {
      method: "PUT",
      headers: { "content-type": contentType, "content-length": String(size) },
    }),
    { aws: { signQuery: true, allHeaders: true } },
  );
  return { url: signed.url, headers: { "Content-Type": contentType } };
}

/** Size and type of a stored object, or null if it isn't there. */
export async function headObject(key: string): Promise<{ size: number; contentType: string } | null> {
  const { c, url } = objectUrl(key);
  const res = await c.client.fetch(url, { method: "HEAD" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Storage HEAD failed (${res.status})`);
  return {
    size: Number(res.headers.get("content-length") ?? -1),
    contentType: (res.headers.get("content-type") ?? "").split(";")[0].trim(),
  };
}

export async function deleteObject(key: string): Promise<void> {
  const { c, url } = objectUrl(key);
  const res = await c.client.fetch(url, { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(`Storage DELETE failed (${res.status})`);
}
