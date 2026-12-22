import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import { getQuestion } from "@/lib/data/questions";
import { acceptAnswerAction, createAnswerAction, createCommentAction } from "@/app/actions";
import { Avatar } from "@/components/Avatar";
import { TagChip } from "@/components/TagChip";
import { VoteButton } from "@/components/VoteButton";
import { shortAgo } from "@/lib/format";
import type { AuthorDTO } from "@/lib/data/dto";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const q = await getQuestion((await params).id);
  return { title: q?.title ?? "Question" };
}

export default async function QuestionDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const question = await getQuestion(id);
  if (!question) notFound();

  return (
    <div className="max-w-[760px] space-y-3">
      <Link href="/questions" className="text-sm font-medium text-muted hover:text-ink">
        ← All questions
      </Link>

      <article className="card p-5 sm:p-6">
        <div className="flex gap-4">
          <div className="shrink-0">
            <VoteButton kind="question" id={question.id} count={question.votes} active={question.viewerVoted} />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl font-semibold leading-snug tracking-tight text-ink">{question.title}</h1>
            <Byline author={question.author} suffix={`asked ${shortAgo(question.createdAt)} · ${question.views} views`} />
            <p className="mt-4 whitespace-pre-wrap text-[15px] leading-relaxed text-ink">{question.body}</p>
            {question.tags.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {question.tags.map((t) => (
                  <TagChip key={t.slug} name={t.name} slug={t.slug} />
                ))}
              </div>
            )}
            <CommentThread comments={question.comments} threadId={question.id} hidden={{ questionId: question.id }} />
          </div>
        </div>
      </article>

      <h2 className="section-title px-1 pt-3">
        {question.answers.length} {question.answers.length === 1 ? "answer" : "answers"}
      </h2>

      {question.answers.map((a) => (
        <article key={a.id} className={`card p-5 sm:p-6 ${a.accepted ? "border-success/40" : ""}`}>
          <div className="flex gap-4">
            <div className="flex shrink-0 flex-col items-center gap-2">
              <VoteButton kind="answer" id={a.id} questionId={question.id} count={a.votes} active={a.viewerVoted} />
              {/* Only the asker sees this; the action re-checks ownership anyway. */}
              {question.viewerIsAuthor && !a.accepted && (
                <form action={acceptAnswerAction}>
                  <input type="hidden" name="answerId" value={a.id} />
                  <button
                    type="submit"
                    aria-label="Mark as the accepted answer"
                    title="Mark as the accepted answer"
                    className="grid h-9 w-12 place-items-center rounded-md border border-line-strong text-subtle transition-colors hover:border-success hover:text-success"
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden />
                  </button>
                </form>
              )}
            </div>
            <div className="min-w-0 flex-1">
              {a.accepted && (
                <p className="mb-2 inline-flex items-center gap-1.5 rounded-md bg-success-soft px-2 py-1 text-xs font-semibold text-success">
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />
                  Accepted answer
                </p>
              )}
              <Byline author={a.author} suffix={shortAgo(a.createdAt)} />
              <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-ink">{a.body}</p>
              <CommentThread comments={a.comments} threadId={question.id} hidden={{ answerId: a.id }} />
            </div>
          </div>
        </article>
      ))}

      <section className="card p-5 sm:p-6" aria-labelledby="your-answer">
        <h3 id="your-answer" className="section-title">
          Your answer
        </h3>
        <p className="mt-0.5 text-sm text-muted">Share what worked for you. Specific beats perfect.</p>
        <form action={createAnswerAction} className="mt-4 space-y-3">
          <input type="hidden" name="questionId" value={question.id} />
          <label htmlFor="answer-body" className="sr-only">
            Your answer
          </label>
          <textarea id="answer-body" name="body" required rows={5} placeholder="Write your answer" className="input resize-y" />
          <div className="flex justify-end">
            <button type="submit" className="btn-primary">
              Post answer
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}

function Byline({ author, suffix }: { author: AuthorDTO; suffix: string }) {
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
      <Avatar name={author.name} image={author.image} color={author.color} size={24} />
      <Link href={`/people/${author.slug}`} className="font-semibold text-ink hover:underline">
        {author.name}
      </Link>
      {author.headline && <span className="truncate">· {author.headline}</span>}
      <span>· {suffix}</span>
    </div>
  );
}

function CommentThread({
  comments,
  threadId,
  hidden,
}: {
  comments: { id: string; body: string; createdAt: Date; author: AuthorDTO }[];
  threadId: string;
  hidden: { questionId?: string; answerId?: string };
}) {
  return (
    <div className="mt-4 border-t border-line pt-3">
      {comments.length > 0 && (
        <ul className="mb-3 space-y-2">
          {comments.map((c) => (
            <li key={c.id} className="text-sm text-ink">
              {c.body}{" "}
              <span className="text-xs text-subtle">
                —{" "}
                <Link href={`/people/${c.author.slug}`} className="hover:underline">
                  {c.author.name}
                </Link>
                , {shortAgo(c.createdAt)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <form action={createCommentAction} className="flex gap-2">
        <input type="hidden" name="threadId" value={threadId} />
        {hidden.questionId && <input type="hidden" name="questionId" value={hidden.questionId} />}
        {hidden.answerId && <input type="hidden" name="answerId" value={hidden.answerId} />}
        <label className="sr-only" htmlFor={`comment-${hidden.answerId ?? hidden.questionId}`}>
          Add a comment
        </label>
        <input id={`comment-${hidden.answerId ?? hidden.questionId}`} name="body" required maxLength={600} placeholder="Add a comment" className="input h-9 flex-1" />
        <button type="submit" className="btn-ghost btn-sm h-9">
          Comment
        </button>
      </form>
    </div>
  );
}
