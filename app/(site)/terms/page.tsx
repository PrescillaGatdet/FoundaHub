import { DocPage } from "@/components/site/DocPage";

export const metadata = { title: "Terms of Service" };

export default function TermsPage() {
  return (
    <DocPage title="Terms of Service" updated="Draft for review before launch">
      <p className="rounded-md bg-warning-soft px-4 py-3 text-sm text-warning">
        This page is a placeholder. The final terms will be prepared with legal counsel before launch.
      </p>
      <h2>What the terms will cover</h2>
      <p>Membership, billing and cancellation; community guidelines; paid masterminds and the organiser payout terms; and how disputes are handled.</p>
    </DocPage>
  );
}
