"use server";

import { revalidatePath } from "next/cache";
import { toggleFollow } from "@/lib/data/network";

export async function toggleFollowAction(slug: string) {
  const res = await toggleFollow(slug);
  revalidatePath(`/people/${slug}`);
  return res;
}
