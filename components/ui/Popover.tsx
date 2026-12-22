"use client";

import { useEffect, useId, useRef, useState } from "react";

/**
 * A button that opens a panel. Closes on outside click, Escape (returning
 * focus to the button) and navigation inside the panel.
 */
export function Popover({
  label,
  button,
  children,
  align = "right",
  width = "w-72",
  buttonClassName = "",
}: {
  label: string;
  button: React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: "left" | "right";
  width?: string;
  buttonClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className={buttonClassName}
      >
        {button}
      </button>
      {open && (
        <div
          id={id}
          className={`absolute top-full z-50 mt-2 ${width} ${align === "right" ? "right-0" : "left-0"} overflow-hidden rounded-lg border border-line bg-surface shadow-pop`}
        >
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
