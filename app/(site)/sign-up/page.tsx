import { redirect } from "next/navigation";
import { SignUpForm } from "@/components/auth/AuthForms";
import { getCurrentUser } from "@/lib/data/auth";

export const metadata = { title: "Join Founda" };

export default async function SignUpPage() {
  if (await getCurrentUser()) redirect("/feed");

  return (
    <div className="bg-bg px-5 py-16">
      <div className="mx-auto max-w-[440px]">
        <h1 className="text-2xl font-semibold tracking-tight text-ink">Join Founda</h1>
        <p className="mt-1 text-sm text-muted">
          Free to join. Upgrade when you want masterminds, mentorship and more workspace rooms.
        </p>
        <div className="card mt-6 p-6">
          <SignUpForm />
        </div>
      </div>
    </div>
  );
}
