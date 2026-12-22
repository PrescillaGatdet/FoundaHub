"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ZodError } from "zod";
import * as agent from "@/lib/data/agent";

export async function renameConversationAction(id: string, title: string): Promise<{ error?: string }> {
  try {
    await agent.renameConversation(id, title);
  } catch (e) {
    if (e instanceof ZodError) return { error: e.issues[0]?.message ?? "Check the name and try again." };
    throw e;
  }
  revalidatePath("/agent", "layout");
  return {};
}

export async function deleteConversationAction(id: string) {
  await agent.deleteConversation(id);
  revalidatePath("/agent", "layout");
  redirect("/agent");
}
