"use client";

import { useActionState, useState } from "react";
import { publishPostAction, sendBackAction, unpublishPostAction, type NoteFormState } from "@/app/blog-actions";

/** A submit button that asks first. For deleting and withdrawing. */
export function ConfirmButton({ message, className = "btn-quiet btn-sm", children }: { message: string; className?: string; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(e) => {
        if (!window.confirm(message)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}

function ActionForm({
  id,
  action,
  label,
  pendingLabel,
  className,
  confirm,
}: {
  id: string;
  action: (s: NoteFormState, f: FormData) => Promise<NoteFormState>;
  label: string;
  pendingLabel: string;
  className: string;
  confirm?: string;
}) {
  const [state, run, pending] = useActionState(action, undefined);
  return (
    <form action={run} className="inline-flex flex-col items-start gap-1">
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        className={className}
        disabled={pending}
        onClick={(e) => {
          if (confirm && !window.confirm(confirm)) e.preventDefault();
        }}
      >
        {pending ? pendingLabel : label}
      </button>
      {state?.error && (
        <p role="alert" className="max-w-xs text-xs text-danger">
          {state.error}
        </p>
      )}
    </form>
  );
}

export function PublishButton({ id }: { id: string }) {
  return <ActionForm id={id} action={publishPostAction} label="Publish" pendingLabel="Publishing…" className="btn-primary btn-sm" />;
}

export function UnpublishButton({ id }: { id: string }) {
  return (
    <ActionForm
      id={id}
      action={unpublishPostAction}
      label="Unpublish"
      pendingLabel="Unpublishing…"
      className="btn-quiet btn-sm"
      confirm="Take this post off the blog? It goes back to the author's drafts and keeps its web address."
    />
  );
}

/** Staff: send a story back to its author with a note. */
export function SendBackForm({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [state, run, pending] = useActionState(sendBackAction, undefined);
  if (!open) {
    return (
      <button type="button" className="btn-ghost btn-sm" onClick={() => setOpen(true)}>
        Send back
      </button>
    );
  }
  return (
    <form action={run} className="basis-full space-y-2 rounded-md border border-line bg-surface-2 p-3">
      <input type="hidden" name="id" value={id} />
      <label htmlFor={`note-${id}`} className="label">
        Note for the author
      </label>
      <textarea
        id={`note-${id}`}
        name="note"
        rows={3}
        required
        minLength={10}
        maxLength={1000}
        autoFocus
        className="input"
        placeholder="What to change before it can go live. Be specific and kind."
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" className="btn-primary btn-sm" disabled={pending}>
          {pending ? "Sending…" : "Send back to author"}
        </button>
        <button type="button" className="btn-quiet btn-sm" onClick={() => setOpen(false)}>
          Cancel
        </button>
        {state?.error && (
          <p role="alert" className="text-xs text-danger">
            {state.error}
          </p>
        )}
      </div>
    </form>
  );
}
