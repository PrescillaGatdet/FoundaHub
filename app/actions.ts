"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import * as questions from "@/lib/data/questions";
import * as events from "@/lib/data/events";
import * as workspace from "@/lib/data/workspace";

// Server actions are independently reachable POST endpoints — a page-level
// check does not cover them. So every function here stays thin and does no
// authorization of its own: it parses the form, delegates to the DAL (which
// authenticates and checks ownership), and revalidates. If a check is missing,
// it is missing in one place instead of twelve.

const str = (data: FormData, key: string) => String(data.get(key) ?? "");

// --- Q&A -------------------------------------------------------------------

export async function createQuestionAction(formData: FormData) {
  const { id } = await questions.createQuestion({
    title: str(formData, "title"),
    body: str(formData, "body"),
    tagSlugs: formData.getAll("tags").map(String).filter(Boolean),
  });

  revalidatePath("/questions");
  redirect(`/questions/${id}`);
}

export async function createAnswerAction(formData: FormData) {
  const questionId = str(formData, "questionId");
  await questions.createAnswer({ questionId, body: str(formData, "body") });
  revalidatePath(`/questions/${questionId}`);
}

export async function createCommentAction(formData: FormData) {
  const questionId = str(formData, "questionId");
  const answerId = str(formData, "answerId");

  await questions.createComment({
    body: str(formData, "body"),
    questionId: questionId || undefined,
    answerId: answerId || undefined,
  });

  revalidatePath(`/questions/${str(formData, "threadId")}`);
}

export async function voteQuestionAction(formData: FormData) {
  const questionId = str(formData, "questionId");
  if (!questionId) return;

  await questions.toggleQuestionVote(questionId);

  revalidatePath(`/questions/${questionId}`);
  revalidatePath("/questions");
}

export async function voteAnswerAction(formData: FormData) {
  const answerId = str(formData, "answerId");
  if (!answerId) return;

  await questions.toggleAnswerVote(answerId);

  const questionId = str(formData, "questionId");
  if (questionId) revalidatePath(`/questions/${questionId}`);
}

export async function acceptAnswerAction(formData: FormData) {
  const { questionId } = await questions.acceptAnswer(str(formData, "answerId"));
  revalidatePath(`/questions/${questionId}`);
}

// Mentorship actions live in app/mentor-actions.ts.

// --- Events ----------------------------------------------------------------

export async function toggleRsvpAction(formData: FormData) {
  await events.toggleRsvp(str(formData, "eventSlug"));
  revalidatePath("/events");
  revalidatePath("/");
}

// --- Workspace -------------------------------------------------------------

/**
 * Called from the room client, so it returns its failure instead of throwing:
 * production builds replace thrown messages with a generic digest, and "this
 * room is full" is something the member needs to read.
 */
export async function startWorkSessionAction(input: {
  roomSlug: string;
  goal: string;
  cameraOn: boolean;
  micOn: boolean;
}): Promise<
  | { ok: true; session: workspace.StartedSessionDTO }
  | { ok: false; error: string }
> {
  try {
    const session = await workspace.startSession(input);
    revalidatePath("/workspace");
    return { ok: true, session };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Could not start your session." };
  }
}
