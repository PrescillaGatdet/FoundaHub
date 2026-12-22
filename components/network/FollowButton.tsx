"use client";

import { useState, useTransition } from "react";
import { Check, Plus } from "lucide-react";
import { toggleFollowAction } from "@/app/network-actions";

export function FollowButton({
  slug,
  name,
  initial,
  size = "sm",
  onChange,
}: {
  slug: string;
  name: string;
  initial: boolean;
  size?: "sm" | "md";
  onChange?: (state: { following: boolean; followers: number }) => void;
}) {
  const [following, setFollowing] = useState(initial);
  const [pending, start] = useTransition();

  const click = () => {
    const previous = following;
    setFollowing(!previous);
    start(async () => {
      try {
        const res = await toggleFollowAction(slug);
        setFollowing(res.following);
        onChange?.(res);
      } catch {
        setFollowing(previous);
      }
    });
  };

  return (
    <button
      type="button"
      onClick={click}
      disabled={pending}
      aria-pressed={following}
      aria-label={following ? `Unfollow ${name}` : `Follow ${name}`}
      className={`${following ? "btn-ghost" : "btn-secondary"} ${size === "sm" ? "btn-sm" : ""} min-w-[96px]`}
    >
      {following ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Plus className="h-3.5 w-3.5" aria-hidden />}
      {following ? "Following" : "Follow"}
    </button>
  );
}
