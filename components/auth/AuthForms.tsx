"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { magicLinkAction, signInAction, signUpAction, type AuthState } from "@/app/auth-actions";

function Message({ state }: { state: AuthState }) {
  if (state?.error)
    return (
      <p role="alert" className="rounded-md bg-danger-soft px-3 py-2.5 text-sm text-danger">
        {state.error}
      </p>
    );
  if (state?.notice)
    return (
      <p role="status" className="rounded-md bg-success-soft px-3 py-2.5 text-sm text-success">
        {state.notice}
      </p>
    );
  return null;
}

export function SignInForm({ next, linkError }: { next?: string; linkError?: boolean }) {
  const [state, action, pending] = useActionState(signInAction, undefined);
  const [linkState, linkAction, linkPending] = useActionState(magicLinkAction, undefined);
  const shown = linkState ?? state ?? (linkError ? { error: "That link has expired. Request a new one below." } : undefined);

  return (
    <div className="space-y-5">
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <Message state={shown} />
        <div>
          <label htmlFor="email" className="label">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            className="input"
            defaultValue={state?.email ?? linkState?.email}
          />
        </div>
        <div>
          <label htmlFor="password" className="label">
            Password
          </label>
          <input id="password" name="password" type="password" autoComplete="current-password" className="input" />
        </div>
        <button type="submit" className="btn-primary h-10 w-full" disabled={pending}>
          {pending ? "Signing in…" : "Sign in"}
        </button>
        <div className="flex items-center gap-3 text-xs text-subtle" aria-hidden>
          <span className="h-px flex-1 bg-line" />
          or
          <span className="h-px flex-1 bg-line" />
        </div>
        <button type="submit" formAction={linkAction} className="btn-ghost h-10 w-full" disabled={linkPending}>
          {linkPending ? "Sending…" : "Email me a sign-in link"}
        </button>
      </form>
      <p className="text-center text-sm text-muted">
        New to Founda?{" "}
        <Link href="/sign-up" className="link">
          Create an account
        </Link>
      </p>
    </div>
  );
}

const ROLES = [
  { value: "Founder", label: "Founder", hint: "Building a company" },
  { value: "Operator", label: "Operator", hint: "Working at a startup" },
  { value: "Investor", label: "Investor", hint: "Angel or fund" },
  { value: "Mentor", label: "Mentor", hint: "Advising founders" },
];

export function SignUpForm() {
  const [state, action, pending] = useActionState(signUpAction, undefined);
  const [role, setRole] = useState("Founder");

  if (state?.notice) return <Message state={state} />;

  return (
    <form
      action={(form) => {
        form.set("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone);
        return action(form);
      }}
      className="space-y-4"
    >
      <Message state={state} />
      <div>
        <label htmlFor="name" className="label">
          Full name
        </label>
        <input id="name" name="name" autoComplete="name" required className="input" />
      </div>
      <div>
        <label htmlFor="email" className="label">
          Email
        </label>
        <input id="email" name="email" type="email" autoComplete="email" required className="input" defaultValue={state?.email} />
      </div>
      <div>
        <label htmlFor="password" className="label">
          Password
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={10}
          required
          className="input"
          aria-describedby="password-hint"
        />
        <p id="password-hint" className="mt-1 text-xs text-subtle">
          At least 10 characters.
        </p>
      </div>
      <fieldset>
        <legend className="label">I am a</legend>
        <div className="grid grid-cols-2 gap-2">
          {ROLES.map((r) => (
            <label
              key={r.value}
              className={`cursor-pointer rounded-md border px-3 py-2 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${
                role === r.value ? "border-brand bg-brand-soft" : "border-line-strong hover:bg-surface-2"
              }`}
            >
              <input
                type="radio"
                name="role"
                value={r.value}
                checked={role === r.value}
                onChange={() => setRole(r.value)}
                className="sr-only"
              />
              <span className="block text-sm font-semibold text-ink">{r.label}</span>
              <span className="block text-xs text-muted">{r.hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="space-y-2.5 pt-1">
        <label className="flex items-start gap-2.5 text-sm text-muted">
          <input type="checkbox" name="terms" required className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--brand)]" />
          <span>
            I agree to the{" "}
            <Link href="/terms" className="link">
              Terms
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="link">
              Privacy Policy
            </Link>
            .
          </span>
        </label>
        {/* CASL: express consent, unticked by default, never required. */}
        <label className="flex items-start gap-2.5 text-sm text-muted">
          <input type="checkbox" name="marketing" className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--brand)]" />
          <span>Send me Founda news, event invitations and occasional offers. Unsubscribe at any time.</span>
        </label>
      </div>
      <button type="submit" className="btn-primary h-10 w-full" disabled={pending}>
        {pending ? "Creating your account…" : "Create account"}
      </button>
      <p className="text-center text-sm text-muted">
        Already a member?{" "}
        <Link href="/sign-in" className="link">
          Sign in
        </Link>
      </p>
    </form>
  );
}
