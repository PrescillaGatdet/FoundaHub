import { ChevronUp } from "lucide-react";
import { voteQuestionAction, voteAnswerAction } from "@/app/actions";

export function VoteButton({
  kind,
  id,
  questionId,
  count,
  active,
}: {
  kind: "question" | "answer";
  id: string;
  questionId?: string;
  count: number;
  active: boolean;
}) {
  const action = kind === "question" ? voteQuestionAction : voteAnswerAction;
  return (
    <form action={action}>
      {kind === "question" ? (
        <input type="hidden" name="questionId" value={id} />
      ) : (
        <>
          <input type="hidden" name="answerId" value={id} />
          {questionId && <input type="hidden" name="questionId" value={questionId} />}
        </>
      )}
      <button
        type="submit"
        aria-pressed={active}
        aria-label={`${active ? "Remove your upvote" : "Upvote"} (${count} ${count === 1 ? "vote" : "votes"})`}
        className={`flex w-12 flex-col items-center rounded-md border py-1.5 text-sm font-semibold tabular-nums transition-colors ${
          active ? "border-brand bg-brand-soft text-brand-text" : "border-line-strong bg-surface text-muted hover:border-brand hover:text-brand-text"
        }`}
      >
        <ChevronUp className="h-4 w-4" aria-hidden />
        <span>{count}</span>
      </button>
    </form>
  );
}
