"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createSupabaseServer } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/safe-redirect";

export type AuthState = { error?: string; notice?: string; email?: string } | undefined;

const safeNext = (raw: FormDataEntryValue | null) => safeRedirectPath(raw);

async function siteUrl() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL;
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}

const SignIn = z.object({
  email: z.email("Enter a valid email address.").transform((e) => e.toLowerCase()),
  password: z.string().min(1, "Enter your password."),
});

export async function signInAction(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = SignIn.safeParse({ email: form.get("email"), password: form.get("password") });
  const email = String(form.get("email") ?? "");
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };

  const supabase = await createSupabaseServer();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    return {
      error: error.code === "email_not_confirmed" ? "Confirm your email first. We sent you a link." : "That email and password don't match.",
      email,
    };
  }
  redirect(safeNext(form.get("next")));
}

export async function magicLinkAction(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = z.email().safeParse(String(form.get("email") ?? "").toLowerCase());
  if (!parsed.success) return { error: "Enter your email address first.", email: String(form.get("email") ?? "") };

  const supabase = await createSupabaseServer();
  const next = safeNext(form.get("next"));
  await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: { shouldCreateUser: false, emailRedirectTo: `${await siteUrl()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  // Same answer whether or not the account exists, so the form can't be used to
  // check who is a member.
  return { notice: `If ${parsed.data} has a Founda account, a sign-in link is on its way.`, email: parsed.data };
}

const SignUp = z.object({
  name: z.string().trim().min(2, "Enter your full name.").max(80),
  email: z.email("Enter a valid email address.").transform((e) => e.toLowerCase()),
  password: z.string().min(10, "Use at least 10 characters for your password.").max(72),
  role: z.enum(["Founder", "Investor", "Mentor", "Operator"]),
  marketing: z.boolean(),
  terms: z.literal(true, { error: "Please accept the terms and privacy policy." }),
  timezone: z.string().max(64).optional(),
});

export async function signUpAction(_: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get("email") ?? "");
  const parsed = SignUp.safeParse({
    name: form.get("name"),
    email,
    password: form.get("password"),
    role: form.get("role"),
    marketing: form.get("marketing") === "on",
    terms: form.get("terms") === "on",
    timezone: form.get("timezone") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message, email };
  const d = parsed.data;

  const supabase = await createSupabaseServer();
  const { data, error } = await supabase.auth.signUp({
    email: d.email,
    password: d.password,
    options: {
      emailRedirectTo: `${await siteUrl()}/auth/callback?next=/feed`,
      // Read once, when the member row is created (lib/data/auth.ts).
      data: { name: d.name, role: d.role, marketing_opt_in: d.marketing, timezone: d.timezone },
    },
  });
  if (error) {
    return {
      error: error.code === "weak_password" ? "Choose a stronger password." : "We couldn't create that account. Try signing in instead.",
      email,
    };
  }
  if (!data.session) return { notice: `Check ${d.email} for a link to confirm your account.`, email };
  redirect("/feed");
}

export async function signOutAction() {
  const supabase = await createSupabaseServer();
  await supabase.auth.signOut();
  redirect("/");
}
