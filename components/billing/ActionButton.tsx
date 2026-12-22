"use client";

import { useActionState } from "react";
import type { BillingState } from "@/app/billing-actions";

/**
 * A one-button form for a billing action. Shows the action's error under the
 * button; on success the action redirects (to Stripe or back into Founda).
 */
export function ActionButton({
  action,
  fields = {},
  children,
  pendingLabel = "One moment…",
  className = "btn-primary w-full",
  disabled = false,
}: {
  action: (state: BillingState, form: FormData) => Promise<BillingState>;
  fields?: Record<string, string>;
  children: React.ReactNode;
  pendingLabel?: string;
  className?: string;
  disabled?: boolean;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction}>
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <button type="submit" disabled={pending || disabled} className={className}>
        {pending ? pendingLabel : children}
      </button>
      {state?.error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}
