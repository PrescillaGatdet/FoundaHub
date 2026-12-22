// What members may upload, shared by the browser (to fail fast) and the
// server (to enforce). Sizes are checked again against the stored object.

export const UPLOAD_PURPOSES = ["avatar", "cover", "post_image", "post_video"] as const;
export type UploadPurpose = (typeof UPLOAD_PURPOSES)[number];

const MB = 1024 * 1024;

export const UPLOAD_RULES: Record<
  UploadPurpose,
  { types: Record<string, string>; maxBytes: number; maxDimension?: number; label: string }
> = {
  avatar: {
    types: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" },
    maxBytes: 5 * MB,
    maxDimension: 512,
    label: "profile photo",
  },
  cover: {
    types: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" },
    maxBytes: 8 * MB,
    maxDimension: 1800,
    label: "cover image",
  },
  post_image: {
    types: { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" },
    maxBytes: 10 * MB,
    maxDimension: 2048,
    label: "photo",
  },
  post_video: {
    types: { "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" },
    maxBytes: 200 * MB,
    label: "video",
  },
};

/** Longest video a post may carry. Checked in the browser before uploading. */
export const MAX_VIDEO_SECONDS = 10 * 60;

/** Upload requests allowed per member per hour. */
export const UPLOADS_PER_HOUR = 30;

export function formatBytes(n: number) {
  return n >= MB ? `${Math.round(n / MB)} MB` : `${Math.round(n / 1024)} KB`;
}
