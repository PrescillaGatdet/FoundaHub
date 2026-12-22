"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { Avatar } from "@/components/Avatar";
import { setProfileImageAction } from "@/app/upload-actions";
import { uploadFile, UploadError } from "@/components/uploads/upload";
import { UPLOAD_RULES, formatBytes } from "@/lib/uploads/rules";

type Kind = "avatar" | "cover";

export function PhotoSettings({ name, color, image, cover }: { name: string; color: string; image: string | null; cover: string | null }) {
  const router = useRouter();
  const [urls, setUrls] = useState({ avatar: image, cover });
  const [busy, setBusy] = useState<{ kind: Kind; progress: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputs = { avatar: useRef<HTMLInputElement>(null), cover: useRef<HTMLInputElement>(null) };

  async function change(kind: Kind, file: File | null) {
    setError(null);
    setBusy({ kind, progress: 0 });
    try {
      let uploadId: string | null = null;
      if (file) uploadId = (await uploadFile(file, kind, (progress) => setBusy({ kind, progress }))).uploadId;
      const res = await setProfileImageAction(kind, uploadId);
      if (!res.ok) throw new UploadError(res.error);
      setUrls((u) => ({ ...u, [kind]: res.url }));
      router.refresh();
    } catch (e) {
      setError(e instanceof UploadError ? e.message : "That didn't work. Please try again.");
    } finally {
      setBusy(null);
    }
  }

  const label = (kind: Kind) => (busy?.kind === kind ? `Uploading… ${Math.round(busy.progress * 100)}%` : urls[kind] ? "Change" : "Upload");

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-lg border border-line">
        <div className="relative h-28 bg-surface-3 sm:h-32">
          {/* eslint-disable-next-line @next/next/no-img-element -- member upload */}
          {urls.cover && <img src={urls.cover} alt="Your cover image" className="h-full w-full object-cover" />}
          <div className="absolute bottom-2 right-2 flex gap-2">
            <button type="button" className="btn-ghost btn-sm" disabled={!!busy} onClick={() => inputs.cover.current?.click()}>
              <Camera className="h-3.5 w-3.5" aria-hidden />
              {label("cover")} cover
            </button>
            {urls.cover && (
              <button type="button" className="btn-ghost btn-sm" disabled={!!busy} onClick={() => change("cover", null)}>
                Remove
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-4 p-4">
          <Avatar name={name} image={urls.avatar} color={color} size={72} />
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary btn-sm" disabled={!!busy} onClick={() => inputs.avatar.current?.click()}>
              <Camera className="h-3.5 w-3.5" aria-hidden />
              {label("avatar")} photo
            </button>
            {urls.avatar && (
              <button type="button" className="btn-ghost btn-sm" disabled={!!busy} onClick={() => change("avatar", null)}>
                Remove photo
              </button>
            )}
          </div>
          <p className="basis-full text-xs text-subtle sm:basis-auto">
            A clear photo of your face helps people recognise you. JPG, PNG or WebP, up to {formatBytes(UPLOAD_RULES.avatar.maxBytes)}. Location data is removed before upload.
          </p>
        </div>
      </div>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      {(["avatar", "cover"] as const).map((kind) => (
        <input
          key={kind}
          ref={inputs[kind]}
          type="file"
          accept={Object.keys(UPLOAD_RULES[kind].types).join(",")}
          className="hidden"
          aria-label={kind === "avatar" ? "Choose a profile photo" : "Choose a cover image"}
          onChange={(e) => {
            const f = e.target.files?.[0] ?? null;
            e.target.value = "";
            if (f) void change(kind, f);
          }}
        />
      ))}
    </div>
  );
}
