import "server-only";

import { prisma } from "@/lib/prisma";
import { requireUser } from "./auth";

export type NotificationDTO = { id: string; title: string; href: string; createdAt: Date; unread: boolean };

export async function getMyNotifications(limit = 8): Promise<NotificationDTO[]> {
  const me = await requireUser();
  const rows = await prisma.notification.findMany({
    where: { userId: me.id },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: { id: true, title: true, href: true, createdAt: true, readAt: true },
  });
  return rows.map((n) => ({ id: n.id, title: n.title, href: n.href, createdAt: n.createdAt, unread: !n.readAt }));
}
