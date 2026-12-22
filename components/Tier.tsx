import Link from "next/link";
import { Lock } from "lucide-react";
import { TIERS, type TierId } from "@/lib/membership/tiers";

// One visual language for tiers everywhere: a badge that says which plan
// something needs (or which plan you are on), and a callout that replaces an
// action the viewer's plan does not cover. The DAL is the real gate — these
// only make sure members never click into a 403.

const STYLE: Record<TierId, string> = {
  free: "bg-surface-3 text-muted",
  access: "bg-brand-soft text-brand-text",
  pro: "bg-brand-soft text-brand-text",
  elite: "bg-warning-soft text-warning",
  partner: "bg-ink text-surface",
};

export function TierBadge({ tier, prefix }: { tier: TierId; prefix?: string }) {
  return (
    <span className={`inline-flex h-6 items-center rounded-md px-2 text-xs font-semibold ${STYLE[tier]}`}>
      {prefix ? `${prefix} ` : ""}
      {TIERS[tier].name}
    </span>
  );
}

function upgradeLink(needs: TierId) {
  const def = TIERS[needs];
  const apply = def.motion === "application" || def.motion === "invite";
  return {
    href: apply ? `/membership/apply?tier=${needs}` : `/pricing#${needs}`,
    cta: apply ? `Apply for ${def.name}` : `Get ${def.name}`,
    name: def.name,
  };
}

export function UpgradeCallout({
  needs,
  message,
  compact = false,
}: {
  needs: TierId;
  message?: string;
  compact?: boolean;
}) {
  const { href, cta, name } = upgradeLink(needs);

  if (compact) {
    return (
      <div>
        <Link href={href} className="btn-secondary w-full">
          <Lock className="h-3.5 w-3.5" aria-hidden />
          {cta}
        </Link>
        <p className="mt-1.5 text-center text-xs text-subtle">{message ?? `Included with ${name}`}</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-line bg-surface-2 p-4">
      <div className="flex items-center gap-2">
        <Lock className="h-4 w-4 text-subtle" aria-hidden />
        <TierBadge tier={needs} />
      </div>
      <p className="mt-2 text-sm text-muted">{message ?? `Included with ${name}.`}</p>
      <Link href={href} className="btn-primary mt-3 w-full">
        {cta}
      </Link>
    </div>
  );
}
