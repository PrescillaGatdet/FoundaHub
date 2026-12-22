"use client";

import { useState, useTransition } from "react";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { Popover } from "@/components/ui/Popover";
import { deleteConversationAction, renameConversationAction } from "@/app/agent-actions";

/** Rename or delete the open conversation. */
export function ConversationMenu({ id, title }: { id: string; title: string }) {
  const [mode, setMode] = useState<"menu" | "rename" | "confirm">("menu");
  const [name, setName] = useState(title);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <Popover
      label="Conversation options"
      align="right"
      width="w-72"
      buttonClassName="btn-quiet h-8 w-8 px-0"
      button={<MoreHorizontal className="h-4 w-4" aria-hidden />}
    >
      {(close) =>
        mode === "rename" ? (
          <form
            className="space-y-2 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              start(async () => {
                const r = await renameConversationAction(id, name);
                if (r.error) setError(r.error);
                else {
                  setError(null);
                  setMode("menu");
                  close();
                }
              });
            }}
          >
            <label htmlFor="conversation-name" className="label">
              Name
            </label>
            <input id="conversation-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} className="input" autoFocus />
            {error && <p className="text-xs text-danger">{error}</p>}
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-quiet btn-sm" onClick={() => setMode("menu")}>
                Cancel
              </button>
              <button type="submit" className="btn-primary btn-sm" disabled={pending}>
                Save
              </button>
            </div>
          </form>
        ) : mode === "confirm" ? (
          <div className="space-y-3 p-3">
            <p className="text-[13px] text-ink">Delete this conversation? This can&apos;t be undone.</p>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-quiet btn-sm" onClick={() => setMode("menu")}>
                Cancel
              </button>
              <button
                type="button"
                className="btn-sm inline-flex h-8 items-center rounded-md bg-danger px-3 text-[13px] font-semibold text-white disabled:opacity-50"
                disabled={pending}
                onClick={() => start(() => deleteConversationAction(id))}
              >
                Delete
              </button>
            </div>
          </div>
        ) : (
          <ul className="p-1">
            <li>
              <button type="button" onClick={() => setMode("rename")} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-ink hover:bg-surface-3">
                <Pencil className="h-4 w-4 text-muted" aria-hidden />
                Rename
              </button>
            </li>
            <li>
              <button type="button" onClick={() => setMode("confirm")} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-sm text-danger hover:bg-danger-soft">
                <Trash2 className="h-4 w-4" aria-hidden />
                Delete
              </button>
            </li>
          </ul>
        )
      }
    </Popover>
  );
}
