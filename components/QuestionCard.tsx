import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Avatar } from "./Avatar";
import { TagChip } from "./TagChip";
import { shortAgo } from "@/lib/format";
import type { QuestionSummaryDTO } from "@/lib/data/questions";

export function QuestionCard({ q }: { q: QuestionSummaryDTO }) {
  return (
    <article className="card flex gap-5 p-5 transition-colors hover:border-line-strong">
      <dl className="hidden w-16 shrink-0 space-y-3 text-center sm:block">
        <div className="flex flex-col-reverse">
          <dt className="text-xs text-muted">{q.votes === 1 ? "vote" : "votes"}</dt>
          <dd className="text-lg font-semibold tabular-nums text-ink">{q.votes}</dd>
        </div>
        <div className={`flex flex-col-reverse rounded-md py-1 ${q.status === "answered" ? "bg-success-soft text-success" : ""}`}>
          <dt className={`text-xs ${q.status === "answered" ? "" : "text-muted"}`}>{q.answerCount === 1 ? "answer" : "answers"}</dt>
          <dd className={`text-lg font-semibold tabular-nums ${q.status === "answered" ? "" : q.answerCount > 0 ? "text-ink" : "text-subtle"}`}>{q.answerCount}</dd>
        </div>
      </dl>

      <div className="min-w-0 flex-1">
        <h3 className="text-[16px] font-semibold leading-snug text-ink">
          <Link href={`/questions/${q.id}`} className="hover:underline">
            {q.title}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-sm text-muted">{q.body}</p>

        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {q.status === "answered" && (
            <span className="chip bg-success-soft text-success">
              <CheckCircle2 className="h-3 w-3" aria-hidden />
              Answered
            </span>
          )}
          {q.tags.map((t) => (
            <TagChip key={t.slug} name={t.name} slug={t.slug} />
          ))}
        </div>

        <div className="mt-3 flex items-center gap-2 text-xs text-muted">
          <Avatar name={q.author.name} image={q.author.image} color={q.author.color} size={22} />
          <Link href={`/people/${q.author.slug}`} className="font-medium text-ink hover:underline">
            {q.author.name}
          </Link>
          <span aria-hidden>·</span>
          <span>{shortAgo(q.createdAt)}</span>
          <span className="sm:hidden">
            · {q.answerCount} {q.answerCount === 1 ? "answer" : "answers"} · {q.votes} {q.votes === 1 ? "vote" : "votes"}
          </span>
        </div>
      </div>
    </article>
  );
}
