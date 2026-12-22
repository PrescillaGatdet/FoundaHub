import Link from "next/link";
import { EmailPrefsForm, ProfileForm } from "@/components/settings/SettingsForms";
import { PhotoSettings } from "@/components/settings/PhotoSettings";
import { ThemeSwitch } from "@/components/ui/ThemeToggle";
import { getMySettings } from "@/lib/data/people";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const s = await getMySettings();

  return (
    <div className="max-w-[720px] space-y-3">
      <div className="px-1 pb-1">
        <h1 className="text-xl font-semibold tracking-tight text-ink">Settings</h1>
        <p className="text-sm text-muted">Signed in as {s.email}</p>
      </div>

      <section className="card p-5 sm:p-6" aria-labelledby="photos">
        <h2 id="photos" className="section-title">
          Photo and cover
        </h2>
        <div className="mt-3">
          <PhotoSettings name={s.name} color={s.color} image={s.image} cover={s.coverImage} />
        </div>
      </section>

      <section className="card p-5 sm:p-6" aria-labelledby="profile">
        <h2 id="profile" className="section-title">
          Profile
        </h2>
        <p className="mb-4 mt-0.5 text-sm text-muted">This is what other members see on your profile and next to your posts.</p>
        <ProfileForm s={s} />
      </section>

      <section className="card p-5 sm:p-6" aria-labelledby="appearance">
        <h2 id="appearance" className="section-title">
          Appearance
        </h2>
        <p className="mb-3 mt-0.5 text-sm text-muted">Choose light, dark, or match your device.</p>
        <div className="max-w-xs">
          <ThemeSwitch />
        </div>
      </section>

      <section className="card p-5 sm:p-6" aria-labelledby="email">
        <h2 id="email" className="section-title">
          Email
        </h2>
        <div className="mt-3">
          <EmailPrefsForm s={s} />
        </div>
      </section>

      <section className="card p-5 sm:p-6" aria-labelledby="data">
        <h2 id="data" className="section-title">
          Your data
        </h2>
        <p className="mt-0.5 text-sm text-muted">
          Download a copy of everything you&apos;ve shared on Founda, or delete your account. Both arrive before launch. Until then,
          email{" "}
          <Link href="mailto:privacy@founda.example" className="link">
            privacy@founda.example
          </Link>{" "}
          and we&apos;ll handle it within 30 days.
        </p>
      </section>
    </div>
  );
}
