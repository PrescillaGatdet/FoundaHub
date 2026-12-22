"use client";

import { useActionState, useState } from "react";
import { Star } from "lucide-react";
import {
  cancelBookingAction,
  completeBookingAction,
  createReviewAction,
  respondToBookingAction,
  type MentorFormState,
} from "@/app/mentor-actions";

function ErrorText({ state }: { state: MentorFormState }) {
  if (!state?.error) return null;
  return (
    <p role="alert" className="text-sm text-danger">
      {state.error}
    </p>
  );
}

/** Mentee: cancel a request or an upcoming session. Asks once before doing it. */
export function CancelBookingButton({ bookingId }: { bookingId: string }) {
  const [state, action, pending] = useActionState(cancelBookingAction, undefined);
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button type="button" className="btn-quiet btn-sm" onClick={() => setConfirming(true)}>
        Cancel
      </button>
    );
  }
  return (
    <form action={action} className="flex flex-col items-end gap-1.5">
      <input type="hidden" name="bookingId" value={bookingId} />
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted">Cancel this session?</span>
        <button type="submit" className="btn-ghost btn-sm text-danger" disabled={pending}>
          {pending ? "Cancelling…" : "Yes, cancel"}
        </button>
        <button type="button" className="btn-quiet btn-sm" onClick={() => setConfirming(false)}>
          Keep it
        </button>
      </div>
      <ErrorText state={state} />
    </form>
  );
}

/** Mentor: confirm (with an optional call link) or decline a request. */
export function RespondToRequestForm({ bookingId }: { bookingId: string }) {
  const [state, action, pending] = useActionState(respondToBookingAction, undefined);
  return (
    <form action={action} className="space-y-2.5">
      <input type="hidden" name="bookingId" value={bookingId} />
      <div>
        <label className="label" htmlFor={`url-${bookingId}`}>
          Call link <span className="font-normal text-subtle">(optional)</span>
        </label>
        <input
          id={`url-${bookingId}`}
          name="meetingUrl"
          type="url"
          inputMode="url"
          placeholder="https://"
          className="input"
        />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button type="submit" name="decision" value="confirm" className="btn-primary btn-sm" disabled={pending}>
          Confirm session
        </button>
        <button type="submit" name="decision" value="decline" className="btn-ghost btn-sm" disabled={pending} formNoValidate>
          Decline
        </button>
        <ErrorText state={state} />
      </div>
    </form>
  );
}

/** Mentor: call off a confirmed session that hasn't happened yet. */
export function MentorCancelButton({ bookingId }: { bookingId: string }) {
  const [state, action, pending] = useActionState(respondToBookingAction, undefined);
  const [confirming, setConfirming] = useState(false);
  if (!confirming) {
    return (
      <button type="button" className="btn-quiet btn-sm" onClick={() => setConfirming(true)}>
        Cancel
      </button>
    );
  }
  return (
    <form action={action} className="flex flex-col items-end gap-1.5">
      <input type="hidden" name="bookingId" value={bookingId} />
      <input type="hidden" name="decision" value="decline" />
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted">Cancel and let them know?</span>
        <button type="submit" className="btn-ghost btn-sm text-danger" disabled={pending}>
          {pending ? "Cancelling…" : "Yes, cancel"}
        </button>
        <button type="button" className="btn-quiet btn-sm" onClick={() => setConfirming(false)}>
          Keep it
        </button>
      </div>
      <ErrorText state={state} />
    </form>
  );
}

/** Mentor: after the session time, record whether it happened. */
export function CompleteBookingForm({ bookingId }: { bookingId: string }) {
  const [state, action, pending] = useActionState(completeBookingAction, undefined);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="bookingId" value={bookingId} />
      <button type="submit" name="outcome" value="completed" className="btn-primary btn-sm" disabled={pending}>
        Mark as completed
      </button>
      <button type="submit" name="outcome" value="no_show" className="btn-ghost btn-sm" disabled={pending}>
        They didn&apos;t come
      </button>
      <ErrorText state={state} />
    </form>
  );
}

/** Mentee: 1–5 stars and a few words, once, after a completed session. */
export function ReviewForm({ bookingId, mentorFirstName }: { bookingId: string; mentorFirstName: string }) {
  const [state, action, pending] = useActionState(createReviewAction, undefined);
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const shown = hover || rating;

  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="bookingId" value={bookingId} />
      <fieldset>
        <legend className="label">How was your session with {mentorFirstName}?</legend>
        <div className="flex items-center gap-1" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className="cursor-pointer rounded p-0.5" onMouseEnter={() => setHover(n)}>
              <input
                type="radio"
                name="rating"
                value={n}
                required
                className="peer sr-only"
                checked={rating === n}
                onChange={() => setRating(n)}
              />
              <span className="sr-only">
                {n} {n === 1 ? "star" : "stars"}
              </span>
              <Star
                aria-hidden
                className={`h-6 w-6 rounded-sm peer-focus-visible:ring-2 peer-focus-visible:ring-brand/40 ${
                  n <= shown ? "fill-current text-warning" : "text-line-strong"
                }`}
              />
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label className="sr-only" htmlFor={`review-${bookingId}`}>
          Your review
        </label>
        <textarea
          id={`review-${bookingId}`}
          name="body"
          rows={3}
          maxLength={1000}
          required
          placeholder="What did you work on, and what changed afterwards? This appears on their profile."
          className="input resize-y"
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="btn-primary btn-sm" disabled={pending}>
          {pending ? "Posting…" : "Post review"}
        </button>
        <ErrorText state={state} />
      </div>
    </form>
  );
}
