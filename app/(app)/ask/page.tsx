import Link from "next/link";
import { getTags } from "@/lib/data/questions";
import { createQuestionAction } from "@/app/actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Ask a question" };

export default async function AskPage() {
  const tags = await getTags();

  return (
    <div className="max-w-[720px] space-y-3">
      <Link href="/questions" className="text-sm font-medium text-muted hover:text-ink">
        ← Back to questions
      </Link>
      <header>
        <h1 className="text-xl font-semibold tracking-tight text-ink">Ask the community</h1>
        <p className="mt-1 text-sm text-muted">Stuck on a tool, a decision or a next step? Ask it plainly. Founders here have been where you are.</p>
      </header>

      <form action={createQuestionAction} className="card space-y-5 p-5 sm:p-6">
        <div>
          <label className="label" htmlFor="title">
            Question
          </label>
          <input id="title" name="title" required maxLength={160} placeholder="How did you price your first B2B contract?" className="input" />
          <p className="mt-1 text-xs text-subtle">Be specific. Imagine you&apos;re asking a knowledgeable friend.</p>
        </div>

        <div>
          <label className="label" htmlFor="body">
            Details
          </label>
          <textarea
            id="body"
            name="body"
            required
            rows={7}
            placeholder="What have you tried? What's the context? What would a good answer look like?"
            className="input resize-y"
          />
        </div>

        <fieldset>
          <legend className="label">Tags</legend>
          <p className="mb-2 text-xs text-subtle">Pick the tools and topics this relates to.</p>
          <div className="flex flex-wrap gap-1.5">
            {tags.map((t) => (
              <label key={t.slug} className="cursor-pointer">
                <input type="checkbox" name="tags" value={t.slug} className="peer sr-only" />
                <span className="chip h-7 border border-transparent px-2.5 transition-colors peer-checked:border-brand peer-checked:bg-brand-soft peer-checked:text-brand-text peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40">
                  {t.name}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
          <Link href="/questions" className="btn-ghost">
            Cancel
          </Link>
          <button type="submit" className="btn-primary">
            Post question
          </button>
        </div>
      </form>
    </div>
  );
}
