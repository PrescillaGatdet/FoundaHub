import Link from "next/link";
import { notFound } from "next/navigation";
import { NavIcon } from "@/components/app/NavIcon";
import { placeholderFor } from "@/lib/nav";

// Sections that are in the navigation but rebuilt in a later phase. Anything
// else at this level is a 404.

export async function generateMetadata({ params }: { params: Promise<{ section: string }> }) {
  const item = placeholderFor((await params).section);
  return { title: item?.label ?? "Not found" };
}

export default async function SectionPlaceholder({ params }: { params: Promise<{ section: string }> }) {
  const item = placeholderFor((await params).section);
  if (!item) notFound();

  return (
    <div className="max-w-[620px]">
      <div className="card px-6 py-12 text-center sm:px-10">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-lg bg-brand-soft text-brand-text">
          <NavIcon name={item.icon} className="h-6 w-6" />
        </span>
        <h1 className="mt-4 text-xl font-semibold tracking-tight text-ink">{item.label}</h1>
        <p className="mx-auto mt-2 max-w-md text-[15px] leading-relaxed text-muted">{item.summary}</p>
        <p className="mt-5 inline-flex rounded-md bg-surface-3 px-3 py-1.5 text-xs font-medium text-muted">
          Being rebuilt in phase {item.phase} of the Founda build
        </p>
        <div className="mt-6">
          <Link href="/feed" className="btn-ghost">
            Back to the feed
          </Link>
        </div>
      </div>
    </div>
  );
}
