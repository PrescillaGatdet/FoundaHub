import { UsersRound } from "lucide-react";

/** A mastermind's cover: the organiser's image, or a quiet neutral tile. */
export function MastermindCover({ image, title, className = "h-32" }: { image: string | null; title: string; className?: string }) {
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element -- member upload, already resized
    return <img src={image} alt="" className={`w-full object-cover ${className}`} />;
  }
  return (
    <div className={`flex w-full items-center justify-center bg-surface-3 ${className}`} aria-hidden>
      <span className="flex items-center gap-2 text-sm font-medium text-subtle">
        <UsersRound className="h-5 w-5" />
        <span className="max-w-[16rem] truncate">{title}</span>
      </span>
    </div>
  );
}

/** Small square used in lists. */
export function MastermindThumb({ image, size = 44 }: { image: string | null; size?: number }) {
  const style = { width: size, height: size };
  if (image) {
    // eslint-disable-next-line @next/next/no-img-element -- member upload
    return <img src={image} alt="" style={style} className="shrink-0 rounded-md object-cover" />;
  }
  return (
    <span style={style} className="grid shrink-0 place-items-center rounded-md bg-surface-3 text-subtle" aria-hidden>
      <UsersRound className="h-5 w-5" />
    </span>
  );
}
