import Link from "next/link";
import { DocPage } from "@/components/site/DocPage";

export const metadata = { title: "About" };

export default function AboutPage() {
  return (
    <DocPage title="About Founda">
      <p className="text-lg text-ink">Founda is a community for founders building companies in Canada and the United States.</p>
      <p>
        Building a company is lonely work. Most founders figure out pricing, hiring and fundraising by trial and error, without anyone
        nearby who has done it before. We started Founda to put those people in the same place: founders a few steps ahead, operators who
        have scaled what you are building, and investors who answer email.
      </p>
      <p>
        Members work alongside each other in live video rooms, learn in small masterminds, book time with mentors, and share what they learn
        along the way.
      </p>
      <p>
        <Link href="/sign-up" className="link">
          Join Founda
        </Link>{" "}
        or write to us at hello@founda.example.
      </p>
    </DocPage>
  );
}
