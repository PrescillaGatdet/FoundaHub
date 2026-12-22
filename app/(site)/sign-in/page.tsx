import { redirect } from "next/navigation";
import { SignInForm } from "@/components/auth/AuthForms";
import { getCurrentUser } from "@/lib/data/auth";
import { safeRedirectPath } from "@/lib/safe-redirect";

export const metadata = { title: "Sign in" };

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string | string[]; error?: string | string[] }>;
}) {
  const params = await searchParams;
  const next = safeRedirectPath(Array.isArray(params.next) ? params.next[0] : params.next);
  // A full member, not just a session: if the member row can't be loaded the
  // form is shown rather than bouncing between here and the app.
  if (await getCurrentUser()) redirect(next);

  return (
    <div className="bg-bg px-5 py-16">
      <div className="mx-auto max-w-[400px]">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Welcome back</h1>
        <p className="mt-1 text-sm text-muted">Sign in to pick up where you left off.</p>
        <div className="card mt-6 p-6">
          <SignInForm next={next} linkError={params.error === "link"} />
        </div>
      </div>
    </div>
  );
}
