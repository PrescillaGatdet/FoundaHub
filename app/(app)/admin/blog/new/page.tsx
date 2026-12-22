import { StoryEditor } from "@/components/blog/StoryEditor";
import { requireStaff } from "@/lib/data/auth";
import { listAllTags } from "@/lib/data/blog";

export const metadata = { title: "New post · Admin" };

export default async function AdminNewPostPage() {
  await requireStaff();
  const tags = await listAllTags();
  return (
    <div className="space-y-4">
      <div>
        <h2 className="section-title">New post</h2>
        <p className="mt-0.5 text-sm text-muted">Published posts go straight to the blog under your name.</p>
      </div>
      <StoryEditor values={{ title: "", excerpt: "", body: "", coverImage: null, tagIds: [], status: "draft" }} tags={tags} staff />
    </div>
  );
}
