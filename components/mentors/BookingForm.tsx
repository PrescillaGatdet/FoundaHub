"use client";

import { useActionState } from "react";
import Link from "next/link";
import { bookSessionAction } from "@/app/mentor-actions";
import { TIERS } from "@/lib/membership/tiers";

export type SlotDay = { key: string; label: string; slots: { id: string; time: string }[] };

/**
 * Pick a time, add a short note, send the request. Times arrive already
 * formatted in the member's time zone by the server, so nothing here depends
 * on the browser's clock.
 */
export function BookingForm({
  offeringId,
  offeringTitle,
  mentorFirstName,
  days,
  zoneLabel,
  allowanceNote,
}: {
  offeringId: string;
  offeringTitle: string;
  mentorFirstName: string;
  days: SlotDay[];
  zoneLabel: string;
  allowanceNote: string | null;
}) {
  const [state, action, pending] = useActionState(bookSessionAction, undefined);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="offeringId" value={offeringId} />

      <fieldset>
        <legend className="label">Pick a time</legend>
        <p className="-mt-1 mb-2 text-xs text-subtle">Shown in {zoneLabel}.</p>
        <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
          {days.map((d) => (
            <div key={d.key}>
              <p className="mb-1.5 text-xs font-semibold text-muted">{d.label}</p>
              <div className="grid grid-cols-2 gap-1.5">
                {d.slots.map((s) => (
                  <label key={s.id} className="cursor-pointer">
                    <input type="radio" name="slotId" value={s.id} required className="peer sr-only" />
                    <span className="flex h-9 items-center justify-center rounded-md border border-line-strong text-sm font-medium text-ink transition-colors hover:bg-surface-2 peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:text-brand-text peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40">
                      {s.time}
                    </span>
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      <div>
        <label className="label" htmlFor="booking-note">
          What would you like to cover?
        </label>
        <textarea
          id="booking-note"
          name="note"
          rows={3}
          maxLength={500}
          placeholder={`A sentence or two helps ${mentorFirstName} prepare.`}
          className="input resize-y"
        />
      </div>

      {state?.error && (
        <div role="alert" className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2.5 text-sm text-danger">
          {state.error}
          {state.needs && (
            <>
              {" "}
              <Link href={`/pricing#${state.needs}`} className="font-semibold underline">
                See {TIERS[state.needs].name}
              </Link>
            </>
          )}
        </div>
      )}

      <button type="submit" className="btn-primary w-full" disabled={pending}>
        {pending ? "Sending request…" : `Request ${offeringTitle.toLowerCase()}`}
      </button>
      <p className="text-center text-xs text-subtle">
        {mentorFirstName} confirms or declines. {allowanceNote}
      </p>
    </form>
  );
}
