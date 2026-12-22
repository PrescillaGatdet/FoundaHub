"use client";

import { useActionState } from "react";
import { saveEmailPrefsAction, saveProfileAction } from "@/app/settings-actions";
import type { MySettingsDTO } from "@/lib/data/people";

// North American zones first: that's where members are.
const ZONES = [
  ["America/St_Johns", "Newfoundland"],
  ["America/Halifax", "Atlantic"],
  ["America/Toronto", "Eastern (Toronto, New York)"],
  ["America/Winnipeg", "Central (Winnipeg, Chicago)"],
  ["America/Regina", "Saskatchewan"],
  ["America/Edmonton", "Mountain (Calgary, Denver)"],
  ["America/Phoenix", "Arizona"],
  ["America/Vancouver", "Pacific (Vancouver, Los Angeles)"],
  ["America/Anchorage", "Alaska"],
  ["Pacific/Honolulu", "Hawaii"],
  ["UTC", "UTC"],
] as const;

function Saved({ state }: { state: { error?: string; saved?: number } | undefined }) {
  if (state?.error)
    return (
      <p role="alert" className="text-sm text-danger">
        {state.error}
      </p>
    );
  if (state?.saved)
    return (
      <p role="status" className="text-sm text-success">
        Saved
      </p>
    );
  return null;
}

export function ProfileForm({ s }: { s: MySettingsDTO }) {
  const [state, action, pending] = useActionState(saveProfileAction, undefined);
  const zones = ZONES.some(([z]) => z === s.timezone) ? ZONES : [[s.timezone, s.timezone] as const, ...ZONES];

  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="name" label="Full name" defaultValue={s.name} required />
        <Field id="headline" label="Headline" defaultValue={s.headline} placeholder="Founder, Acme · payroll for restaurants" />
        <Field id="company" label="Company" defaultValue={s.company} />
        <Field id="location" label="Location" defaultValue={s.location} placeholder="Toronto, ON" />
        <Field id="website" label="Website" defaultValue={s.website} placeholder="https://" type="url" />
        <div>
          <label htmlFor="timezone" className="label">
            Time zone
          </label>
          <select id="timezone" name="timezone" defaultValue={s.timezone} className="input">
            {zones.map(([z, label]) => (
              <option key={z} value={z}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="bio" className="label">
          About
        </label>
        <textarea id="bio" name="bio" rows={5} maxLength={1200} defaultValue={s.bio} className="input" placeholder="What you're building, what you've done before, and what you can help with." />
      </div>
      <div className="flex items-center gap-3">
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? "Saving…" : "Save profile"}
        </button>
        <Saved state={state} />
      </div>
    </form>
  );
}

export function EmailPrefsForm({ s }: { s: MySettingsDTO }) {
  const [state, action, pending] = useActionState(saveEmailPrefsAction, undefined);
  return (
    <form action={action} className="space-y-4">
      <label className="flex items-start gap-3">
        <input type="checkbox" name="marketing" defaultChecked={s.marketingOptIn} className="mt-1 h-4 w-4 shrink-0 accent-[var(--brand)]" />
        <span>
          <span className="block text-sm font-semibold text-ink">News, event invitations and offers</span>
          <span className="block text-sm text-muted">
            A few emails a month at most.
            {s.marketingOptIn && s.marketingOptInAt
              ? ` You opted in on ${new Date(s.marketingOptInAt).toLocaleDateString("en-CA", { dateStyle: "long" })}.`
              : ""}
          </span>
        </span>
      </label>
      <p className="text-sm text-muted">
        Account emails, like receipts, sign-in links and booking confirmations, are always sent.
      </p>
      <div className="flex items-center gap-3">
        <button type="submit" className="btn-ghost" disabled={pending}>
          {pending ? "Saving…" : "Save email preferences"}
        </button>
        <Saved state={state} />
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  defaultValue,
  placeholder,
  required,
  type = "text",
}: {
  id: string;
  label: string;
  defaultValue: string;
  placeholder?: string;
  required?: boolean;
  type?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="label">
        {label}
      </label>
      <input id={id} name={id} type={type} defaultValue={defaultValue} placeholder={placeholder} required={required} className="input" />
    </div>
  );
}
