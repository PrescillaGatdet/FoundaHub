"use client";

import { useActionState, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, Pin, PinOff, Trash2 } from "lucide-react";
import {
  createCommentAction,
  createMastermindAction,
  createPostAction,
  deletePostAction,
  joinMastermindAction,
  leaveMastermindAction,
  payoutDashboardAction,
  pinPostAction,
  respondToRequestAction,
  reviewMastermindAction,
  startPayoutSetupAction,
  updateMastermindAction,
  type FormState,
} from "@/app/mastermind-actions";
import { uploadFile, UploadError } from "@/components/uploads/upload";

function Message({ state }: { state: FormState }) {
  if (state?.error)
    return (
      <p role="alert" className="mt-2 text-sm text-danger">
        {state.error}
      </p>
    );
  if (state?.notice)
    return (
      <p role="status" className="mt-2 text-sm text-success">
        {state.notice}
      </p>
    );
  return null;
}

// ---------------------------------------------------------------------------
// Joining
// ---------------------------------------------------------------------------

export function JoinButton({ slug, label, requestMode }: { slug: string; label: string; requestMode: boolean }) {
  const [state, action, pending] = useActionState(joinMastermindAction, undefined);
  const [asking, setAsking] = useState(false);

  if (state?.notice) return <Message state={state} />;

  if (requestMode && !asking) {
    return (
      <button type="button" className="btn-primary w-full" onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="slug" value={slug} />
      {requestMode && (
        <div>
          <label htmlFor="join-note" className="label">
            A note for the organiser
          </label>
          <textarea
            id="join-note"
            name="note"
            rows={4}
            required
            minLength={20}
            maxLength={600}
            placeholder="What you're building, your stage, and what you hope to get from the group."
            className="input resize-y"
          />
        </div>
      )}
      <button type="submit" disabled={pending} className="btn-primary w-full">
        {pending ? "One moment…" : requestMode ? "Send request" : label}
      </button>
      <Message state={state} />
    </form>
  );
}

export function LeaveButton({ slug, paidMonthly }: { slug: string; paidMonthly: boolean }) {
  const [state, action, pending] = useActionState(leaveMastermindAction, undefined);
  if (state?.notice) return <Message state={state} />;
  return (
    <form
      action={action}
      onSubmit={(e) => {
        const text = paidMonthly
          ? "Leave this mastermind? Your subscription stops and you keep access until the end of the month you've paid for."
          : "Leave this mastermind?";
        if (!confirm(text)) e.preventDefault();
      }}
    >
      <input type="hidden" name="slug" value={slug} />
      <button type="submit" disabled={pending} className="btn-quiet btn-sm">
        Leave mastermind
      </button>
      <Message state={state} />
    </form>
  );
}

// ---------------------------------------------------------------------------
// Inside the room
// ---------------------------------------------------------------------------

export function PostComposer({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState(createPostAction, undefined);
  return (
    <form key={state?.ok ?? 0} action={action} className="card space-y-2.5 p-4">
      <input type="hidden" name="slug" value={slug} />
      <label htmlFor="group-post-title" className="sr-only">
        Title
      </label>
      <input id="group-post-title" name="title" maxLength={160} placeholder="Title (optional)" className="input" />
      <label htmlFor="group-post-body" className="sr-only">
        Post
      </label>
      <textarea id="group-post-body" name="body" required rows={3} maxLength={5000} placeholder="Share an update or ask the group. It stays inside." className="input resize-y" />
      <div className="flex items-center justify-end gap-3">
        <Message state={state} />
        <button type="submit" disabled={pending} className="btn-primary btn-sm">
          {pending ? "Posting…" : "Post"}
        </button>
      </div>
    </form>
  );
}

export function ReplyForm({ slug, postId }: { slug: string; postId: string }) {
  const [state, action, pending] = useActionState(createCommentAction, undefined);
  return (
    <form key={state?.ok ?? 0} action={action}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="postId" value={postId} />
      <div className="flex gap-2">
        <label htmlFor={`reply-${postId}`} className="sr-only">
          Reply
        </label>
        <input id={`reply-${postId}`} name="body" required maxLength={2000} placeholder="Reply" className="input h-9 flex-1" />
        <button type="submit" disabled={pending} className="btn-ghost btn-sm h-9">
          Reply
        </button>
      </div>
      <Message state={state} />
    </form>
  );
}

export function PostTools({ slug, postId, canDelete, canPin, pinned }: { slug: string; postId: string; canDelete: boolean; canPin: boolean; pinned: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
      router.refresh();
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="flex shrink-0 items-center gap-1">
      {canPin && (
        <button
          type="button"
          disabled={busy}
          onClick={() => run(() => pinPostAction(slug, postId, !pinned))}
          aria-label={pinned ? "Unpin post" : "Pin post"}
          title={pinned ? "Unpin" : "Pin to the top"}
          className="grid h-8 w-8 place-items-center rounded-md text-subtle hover:bg-surface-3 hover:text-ink"
        >
          {pinned ? <PinOff className="h-4 w-4" aria-hidden /> : <Pin className="h-4 w-4" aria-hidden />}
        </button>
      )}
      {canDelete && (
        <button
          type="button"
          disabled={busy}
          onClick={() => confirm("Delete this post and its replies?") && run(() => deletePostAction(slug, postId))}
          aria-label="Delete post"
          title="Delete"
          className="grid h-8 w-8 place-items-center rounded-md text-subtle hover:bg-danger-soft hover:text-danger"
        >
          <Trash2 className="h-4 w-4" aria-hidden />
        </button>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Organisers
// ---------------------------------------------------------------------------

export function RequestButtons({ slug, member }: { slug: string; member: string }) {
  const [state, action, pending] = useActionState(respondToRequestAction, undefined);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="member" value={member} />
      <button type="submit" name="decision" value="approve" disabled={pending} className="btn-primary btn-sm">
        Approve
      </button>
      <button type="submit" name="decision" value="decline" disabled={pending} className="btn-ghost btn-sm">
        Decline
      </button>
      <Message state={state} />
    </form>
  );
}

export function PayoutSetup({ ready, onStripe }: { ready: boolean; onStripe: boolean }) {
  const [state, action, pending] = useActionState(startPayoutSetupAction, undefined);
  const [dash, dashAction, dashPending] = useActionState(payoutDashboardAction, undefined);
  if (ready) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <p className="text-sm text-success">Payouts are set up. Members&apos; payments go to your bank account.</p>
        {onStripe && (
          <form action={dashAction}>
            <button type="submit" disabled={dashPending} className="btn-ghost btn-sm">
              Open payout dashboard
            </button>
            <Message state={dash} />
          </form>
        )}
      </div>
    );
  }
  return (
    <form action={action} className="space-y-3">
      <p className="text-sm text-muted">
        Paid masterminds are paid out through Stripe, our payments partner. You&apos;ll confirm your identity and add a bank account; it takes about five minutes.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <div>
          <label htmlFor="country" className="label">
            Where you&apos;ll be paid
          </label>
          <select id="country" name="country" className="input w-44" defaultValue="CA">
            <option value="CA">Canada</option>
            <option value="US">United States</option>
          </select>
        </div>
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "One moment…" : "Set up payouts"}
        </button>
      </div>
      <Message state={state} />
    </form>
  );
}

type FormDefaults = {
  slug?: string;
  title?: string;
  description?: string;
  industry?: string;
  joinMode?: "open" | "request";
  memberLimit?: number;
  coverImage?: string | null;
  priceLabel?: string;
};

export function MastermindForm({ industries, defaults, payoutsReady }: { industries: readonly string[]; defaults?: FormDefaults; payoutsReady: boolean }) {
  const editing = !!defaults?.slug;
  const [state, action, pending] = useActionState(editing ? updateMastermindAction : createMastermindAction, undefined);
  const [pricing, setPricing] = useState<"free" | "one_time" | "monthly">("free");
  const [cover, setCover] = useState<{ preview: string | null; uploadId?: string; progress?: number }>({ preview: defaults?.coverImage ?? null });
  const [coverError, setCoverError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  async function pickCover(f: File | undefined) {
    if (!f) return;
    setCoverError(null);
    const preview = URL.createObjectURL(f);
    setCover({ preview, progress: 0 });
    try {
      const done = await uploadFile(f, "cover", (progress) => setCover({ preview, progress }));
      setCover({ preview, uploadId: done.uploadId });
    } catch (e) {
      setCover({ preview: defaults?.coverImage ?? null });
      setCoverError(e instanceof UploadError ? e.message : "Upload failed. Please try again.");
    }
  }

  const uploading = cover.progress !== undefined;
  const paidBlocked = !editing && pricing !== "free" && !payoutsReady;

  return (
    <form action={action} className="space-y-5">
      {editing && <input type="hidden" name="slug" value={defaults.slug} />}
      {cover.uploadId && <input type="hidden" name="coverUploadId" value={cover.uploadId} />}

      <div>
        <span className="label">Cover image</span>
        <div className="relative overflow-hidden rounded-md border border-line bg-surface-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- local preview or member upload */}
          {cover.preview ? <img src={cover.preview} alt="" className="h-36 w-full object-cover" /> : <div className="h-36" />}
          <div className="absolute bottom-2 right-2">
            <button type="button" className="btn-ghost btn-sm" disabled={uploading} onClick={() => file.current?.click()}>
              <Camera className="h-3.5 w-3.5" aria-hidden />
              {uploading ? `Uploading… ${Math.round((cover.progress ?? 0) * 100)}%` : cover.preview ? "Change" : "Add a cover"}
            </button>
          </div>
        </div>
        <input
          ref={file}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            void pickCover(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {coverError && <p className="mt-1.5 text-sm text-danger">{coverError}</p>}
        <p className="mt-1.5 text-xs text-subtle">Optional. A wide photo works best.</p>
      </div>

      <div>
        <label htmlFor="title" className="label">
          Name
        </label>
        <input id="title" name="title" required minLength={6} maxLength={80} defaultValue={defaults?.title} placeholder="B2B SaaS founders, first $1M ARR" className="input" />
      </div>

      <div>
        <label htmlFor="description" className="label">
          Description
        </label>
        <textarea
          id="description"
          name="description"
          required
          minLength={120}
          maxLength={2000}
          rows={6}
          defaultValue={defaults?.description}
          placeholder="Who it's for, how often you meet, what members get, and why you're the right person to run it."
          className="input resize-y"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="industry" className="label">
            Focus
          </label>
          <select id="industry" name="industry" className="input" defaultValue={defaults?.industry ?? "General"}>
            {industries.map((i) => (
              <option key={i}>{i}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="memberLimit" className="label">
            Member limit
          </label>
          <input id="memberLimit" name="memberLimit" type="number" min={3} max={200} required defaultValue={defaults?.memberLimit ?? 12} className="input" />
        </div>
      </div>

      <fieldset>
        <legend className="label">Who can join</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            { value: "open", title: "Anyone", body: "Members join straight away." },
            { value: "request", title: "By request", body: "You approve each member first." },
          ].map((o) => (
            <label key={o.value} className="flex cursor-pointer gap-3 rounded-md border border-line-strong p-3 has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
              <input type="radio" name="joinMode" value={o.value} defaultChecked={(defaults?.joinMode ?? "request") === o.value} className="mt-1 accent-[var(--brand)]" />
              <span>
                <span className="block text-sm font-semibold text-ink">{o.title}</span>
                <span className="block text-xs text-muted">{o.body}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {editing ? (
        <p className="rounded-md bg-surface-2 px-3 py-2.5 text-sm text-muted">
          Price: <span className="font-semibold text-ink">{defaults.priceLabel}</span>. Prices can&apos;t change once set, because members signed up for this one. Write to the Founda team if you need to.
        </p>
      ) : (
        <fieldset>
          <legend className="label">Price</legend>
          <div className="grid gap-2 sm:grid-cols-3">
            {[
              { value: "free", title: "Free" },
              { value: "monthly", title: "Monthly" },
              { value: "one_time", title: "One-time" },
            ].map((o) => (
              <label key={o.value} className="flex cursor-pointer items-center gap-2.5 rounded-md border border-line-strong p-3 text-sm font-semibold text-ink has-[:checked]:border-brand has-[:checked]:bg-brand-soft">
                <input
                  type="radio"
                  name="pricing"
                  value={o.value}
                  checked={pricing === o.value}
                  onChange={() => setPricing(o.value as typeof pricing)}
                  className="accent-[var(--brand)]"
                />
                {o.title}
              </label>
            ))}
          </div>
          {pricing !== "free" && (
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <div>
                <label htmlFor="price" className="label">
                  Amount
                </label>
                <input id="price" name="price" type="number" min={5} max={5000} step="1" required className="input w-32" placeholder="49" />
              </div>
              <div>
                <label htmlFor="currency" className="label">
                  Currency
                </label>
                <select id="currency" name="currency" className="input w-28" defaultValue="cad">
                  <option value="cad">CAD</option>
                  <option value="usd">USD</option>
                </select>
              </div>
              <p className="pb-2 text-xs text-muted">{pricing === "monthly" ? "Charged every month until the member leaves." : "Charged once."} Founda keeps 15%; Stripe&apos;s card fees come out of the rest.</p>
            </div>
          )}
          {pricing === "free" && <input type="hidden" name="currency" value="cad" />}
          {paidBlocked && <p className="mt-2 text-sm text-warning">Set up payouts above before submitting a paid mastermind.</p>}
        </fieldset>
      )}

      <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
        <Message state={state} />
        <button type="submit" disabled={pending || uploading || paidBlocked} className="btn-primary">
          {pending ? "Saving…" : editing ? "Save changes" : "Submit for review"}
        </button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------

export function ReviewForm({ id, status, feePercent }: { id: string; status: string; feePercent: number }) {
  const [state, action, pending] = useActionState(reviewMastermindAction, undefined);
  return (
    <form action={action} className="space-y-2.5">
      <input type="hidden" name="id" value={id} />
      {status === "pending_review" && (
        <>
          <div className="flex flex-wrap items-end gap-2">
            <div>
              <label htmlFor={`fee-${id}`} className="label">
                Founda fee (%)
              </label>
              <input id={`fee-${id}`} name="feePercent" type="number" min={0} max={50} defaultValue={feePercent} className="input h-9 w-24" />
            </div>
            <div className="min-w-[14rem] flex-1">
              <label htmlFor={`note-${id}`} className="label">
                Note to the organiser
              </label>
              <input id={`note-${id}`} name="note" maxLength={600} placeholder="Required when declining" className="input h-9" />
            </div>
          </div>
          <div className="flex gap-2">
            <button type="submit" name="decision" value="approve" disabled={pending} className="btn-primary btn-sm">
              Approve
            </button>
            <button type="submit" name="decision" value="decline" disabled={pending} className="btn-ghost btn-sm">
              Decline
            </button>
          </div>
        </>
      )}
      {status === "active" && (
        <button type="submit" name="decision" value="suspend" disabled={pending} className="btn-ghost btn-sm" onClick={(e) => !confirm("Suspend this mastermind? Members lose access until it's restored.") && e.preventDefault()}>
          Suspend
        </button>
      )}
      {status === "suspended" && (
        <button type="submit" name="decision" value="restore" disabled={pending} className="btn-ghost btn-sm">
          Restore
        </button>
      )}
      <Message state={state} />
    </form>
  );
}
