import "server-only";

import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { deleteObject, headObject, keyFromPublicUrl, presignUpload, publicUrlFor } from "@/lib/storage";
import { UPLOAD_PURPOSES, UPLOAD_RULES, UPLOADS_PER_HOUR, formatBytes, type UploadPurpose } from "@/lib/uploads/rules";
import { Forbidden, requireUser } from "./auth";

// Uploads happen in three steps, so no file reaches storage without an owner
// and a checked type and size:
//   1. requestUpload: the server approves type and size, records a pending
//      Upload and returns a signed URL that only accepts exactly that file.
//   2. The browser PUTs the file to storage.
//   3. completeUpload: the server checks the stored object matches and marks
//      it ready. Only ready uploads can be attached to a profile or a post.

export class UploadRejected extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UploadRejected";
  }
}

const RequestInput = z.object({
  purpose: z.enum(UPLOAD_PURPOSES),
  contentType: z.string().max(100),
  size: z.number().int().positive(),
});

export async function requestUpload(raw: unknown) {
  const me = await requireUser();
  const input = RequestInput.parse(raw);
  const rule = UPLOAD_RULES[input.purpose];

  const ext = rule.types[input.contentType];
  if (!ext) throw new UploadRejected(`That file type isn't supported for a ${rule.label}.`);
  if (input.size > rule.maxBytes) throw new UploadRejected(`A ${rule.label} can be at most ${formatBytes(rule.maxBytes)}.`);

  const recent = await prisma.upload.count({
    where: { userId: me.id, createdAt: { gte: new Date(Date.now() - 3_600_000) } },
  });
  if (recent >= UPLOADS_PER_HOUR) throw new UploadRejected("You've uploaded a lot in the last hour. Try again a little later.");

  const key = `${input.purpose}/${me.id}/${crypto.randomUUID()}.${ext}`;
  const upload = await prisma.upload.create({
    data: { userId: me.id, key, purpose: input.purpose, contentType: input.contentType, size: input.size },
    select: { id: true },
  });
  const signed = await presignUpload(key, input.contentType, input.size);
  return { uploadId: upload.id, url: signed.url, headers: signed.headers };
}

export async function completeUpload(uploadId: string) {
  const me = await requireUser();
  const upload = await prisma.upload.findUnique({ where: { id: uploadId } });
  if (!upload || upload.userId !== me.id) throw new Forbidden("That upload isn't yours.");
  if (upload.status !== "pending") return { uploadId, url: publicUrlFor(upload.key) };

  const stored = await headObject(upload.key);
  if (!stored) throw new UploadRejected("The file didn't finish uploading. Please try again.");
  if (stored.size !== upload.size || stored.contentType !== upload.contentType) {
    await deleteObject(upload.key);
    await prisma.upload.delete({ where: { id: upload.id } });
    throw new UploadRejected("The uploaded file didn't match what was expected. Please try again.");
  }
  await prisma.upload.update({ where: { id: upload.id }, data: { status: "ready" } });
  return { uploadId, url: publicUrlFor(upload.key) };
}

/**
 * A ready upload of the caller's, for one purpose, as a public URL. Used by
 * every place that attaches a file, so nobody can attach someone else's file
 * or a video where a photo belongs.
 */
export async function claimUpload(uploadId: string, purposes: UploadPurpose[]) {
  const me = await requireUser();
  // Single use: flipping ready → used in one statement means the same file
  // can't be attached twice (and then deleted out from under the other post).
  const claimed = await prisma.upload.updateMany({
    where: { id: uploadId, userId: me.id, status: "ready", purpose: { in: purposes } },
    data: { status: "used" },
  });
  const upload = claimed.count === 1 ? await prisma.upload.findUnique({ where: { id: uploadId } }) : null;
  if (!upload) throw new UploadRejected("That file can't be used here. Please upload it again.");
  return { url: publicUrlFor(upload.key), purpose: upload.purpose as UploadPurpose, contentType: upload.contentType };
}

/** Sets the caller's profile photo or cover from a ready upload; removes the old file. */
export async function setProfileImage(kind: "avatar" | "cover", uploadId: string | null) {
  const me = await requireUser();
  const current = await prisma.user.findUniqueOrThrow({ where: { id: me.id }, select: { image: true, coverImage: true } });
  const url = uploadId ? (await claimUpload(uploadId, [kind])).url : null;

  await prisma.user.update({ where: { id: me.id }, data: kind === "avatar" ? { image: url } : { coverImage: url } });

  const old = kind === "avatar" ? current.image : current.coverImage;
  const oldKey = old ? keyFromPublicUrl(old) : null;
  if (oldKey && old !== url) {
    await deleteObject(oldKey).catch(() => {});
    await prisma.upload.deleteMany({ where: { key: oldKey, userId: me.id } });
  }
  return { url };
}
