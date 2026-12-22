"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { X } from "lucide-react";
import { requestIntroAction, saveListingAction, setListingActiveAction } from "@/app/cofounder-actions";

type Option = readonly [value: string, label: string];

export type ListingValues = {
  headline: string;
  about: string;
  bring: string;
  seeking: string;
  skills: string;
  industries: string;
  stage: string;
  commitment: string;
  equity: string;
  location: string;
  remoteOk: boolean;
  isActive: boolean;
} | null;

export function ListingForm({
  values,
  options,
}: {
  values: ListingValues;
  options: { areas: Option[]; stages: Option[]; commitments: Option[]; equity: Option[] };
}) {
  const [state, action, pending] = useActionState(saveListingAction, undefined);
  const [activePending, startActive] = useTransition();

  return (
    <form action={action} className="space-y-4">
      {values && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-line bg-surface-2 px-4 py-3">
          <p className="text-sm text-ink">
            {values.isActive ? (
              <>
                <span className="font-semibold">Your listing is live.</span> Founders can find you and ask for an intro.
              </>
            ) : (
              <>
                <span className="font-semibold">Your listing is hidden.</span> Nobody can see it until you show it again.
              </>
            )}
          </p>
          <button
            type="button"
            className="btn-ghost btn-sm"
            disabled={activePending}
            onClick={() => startActive(() => setListingActiveAction(!values.isActive))}
          >
            {values.isActive ? "Hide listing" : "Show listing"}
          </button>
        </div>
      )}

      <Field label="One-line summary" hint="What you're building, or want to build.">
        <input name="headline" required maxLength={140} defaultValue={values?.headline} className="input" placeholder="Scheduling software for physio clinics, looking for a technical co-founder" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select name="bring" label="I bring" options={options.areas} value={values?.bring ?? "business"} />
        <Select name="seeking" label="I'm looking for" options={options.areas} value={values?.seeking ?? "technical"} />
        <Select name="stage" label="Stage" options={options.stages} value={values?.stage ?? "idea"} />
        <Select name="commitment" label="Commitment" options={options.commitments} value={values?.commitment ?? "full_time"} />
        <Select name="equity" label="Equity" options={options.equity} value={values?.equity ?? "equal"} />
        <Field label="Location" hint="City, province or state">
          <input name="location" maxLength={80} defaultValue={values?.location} className="input" placeholder="Toronto, ON" />
        </Field>
      </div>
      <Field label="Skills" hint="Comma-separated, up to 12">
        <input name="skills" defaultValue={values?.skills} className="input" placeholder="Sales, pricing, healthcare operations" />
      </Field>
      <Field label="Industries" hint="Comma-separated, up to 6">
        <input name="industries" defaultValue={values?.industries} className="input" placeholder="Health tech, SaaS" />
      </Field>
      <Field label="About you and the idea" hint="Background, what you've done so far, what a great co-founder looks like to you.">
        <textarea name="about" required rows={6} maxLength={2000} defaultValue={values?.about} className="input" />
      </Field>
      <label className="flex items-center gap-2.5 text-sm text-ink">
        <input type="checkbox" name="remoteOk" defaultChecked={values?.remoteOk ?? true} className="h-4 w-4 accent-[var(--brand)]" />
        Open to working remotely
      </label>
      <div className="flex items-center gap-3">
        <button type="submit" className="btn-primary" disabled={pending}>
          {pending ? "Saving…" : values ? "Save listing" : "Publish listing"}
        </button>
        {state?.error && (
          <p role="alert" className="text-sm text-danger">
            {state.error}
          </p>
        )}
        {state?.ok && !state.error && (
          <p role="status" className="text-sm text-success">
            Saved
          </p>
        )}
      </div>
    </form>
  );
}

export function IntroButton({ slug, name, disabledReason }: { slug: string; name: string; disabledReason?: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(requestIntroAction, undefined);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);

  if (state?.ok) return <span className="chip h-8 px-3">Intro requested</span>;

  return (
    <>
      <button
        type="button"
        className="btn-primary btn-sm"
        onClick={() => setOpen(true)}
        disabled={!!disabledReason}
        title={disabledReason}
      >
        Request intro
      </button>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        className="m-auto w-[min(520px,calc(100vw-2rem))] rounded-lg border border-line bg-surface p-0 text-ink shadow-pop backdrop:bg-black/40"
        aria-labelledby={`intro-${slug}`}
      >
        <form action={action} className="p-5">
          <input type="hidden" name="slug" value={slug} />
          <div className="flex items-start justify-between gap-3">
            <h2 id={`intro-${slug}`} className="text-lg font-semibold">
              Ask {name.split(" ")[0]} for an intro
            </h2>
            <button type="button" onClick={() => setOpen(false)} className="grid h-8 w-8 place-items-center rounded-md text-muted hover:bg-surface-3" aria-label="Close">
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
          <p className="mt-1 text-sm text-muted">
            They&apos;ll see your listing and this note. If they accept, you&apos;ll both see each other&apos;s email address.
          </p>
          <label htmlFor={`msg-${slug}`} className="label mt-4">
            Your note
          </label>
          <textarea id={`msg-${slug}`} name="message" required rows={5} maxLength={1000} className="input" placeholder="What caught your eye, what you'd bring, and how you'd like to start talking." />
          {state?.error && (
            <p role="alert" className="mt-2 text-sm text-danger">
              {state.error}
            </p>
          )}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={pending}>
              {pending ? "Sending…" : "Send request"}
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-subtle">{hint}</span>}
    </label>
  );
}

function Select({ name, label, options, value }: { name: string; label: string; options: Option[]; value: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <select name={name} defaultValue={value} className="input">
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
}
