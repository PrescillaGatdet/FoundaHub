import { DocPage } from "@/components/site/DocPage";

export const metadata = { title: "Privacy Policy" };

export default function PrivacyPage() {
  return (
    <DocPage title="Privacy Policy" updated="Draft for review before launch">
      <p className="rounded-md bg-warning-soft px-4 py-3 text-sm text-warning">
        This page is a placeholder. The final policy will be prepared with legal counsel to cover PIPEDA, Quebec Law 25 and US state
        privacy laws including the CCPA.
      </p>
      <h2>What this policy will cover</h2>
      <p>What we collect when you join and use Founda, why we collect it, who we share it with, and how long we keep it.</p>
      <p>Where your data is stored (North America), and the service providers who process it on our behalf.</p>
      <p>Your rights: to access, correct, download and delete your data, and to withdraw consent to marketing email at any time.</p>
      <h2>Contact</h2>
      <p>Questions about privacy can be sent to privacy@founda.example.</p>
    </DocPage>
  );
}
