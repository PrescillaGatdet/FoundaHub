import Link from "next/link";
import { StoryEditor } from "@/components/blog/StoryEditor";
import { requireUser } from "@/lib/data/auth";
import { listAllTags } from "@/lib/data/blog";

export const metadata = { title: "New story" };

export default async function NewStoryPage() {
  const [me, tags] = await Promise.all([requireUser(), listAllTags()]);
  return (
    <div className="max-w-[860px] space-y-4">
      <header>
        <Link href={me.isStaff ? "/admin/blog" : "/stories"} className="text-sm font-medium text-muted hover:text-ink">
          {me.isStaff ? "Admin · Blog" : "My stories"}
        </Link>
        <h1 className="mt-1 text-xl font-semibold tracking-tight text-ink">New story</h1>
        <p className="mt-1 text-sm text-muted">
          {me.isStaff
            ? "As staff, you can publish straight to the blog."
            : "Save as you go. When it's ready, send it for review and the Founda team will read it, usually within a week."}
        </p>
      </header>
      <StoryEditor values={{ title: "", excerpt: "", body: "", coverImage: null, tagIds: [], status: "draft" }} tags={tags} staff={me.isStaff} />
    </div>
  );
}
