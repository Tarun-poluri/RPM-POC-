"use client";

import { useEffect, useId, useRef } from "react";
import { Button } from "@/components/ui/button";
import type { ConfirmDialogProps } from "@/types/components/ui-type";

/** A popup that asks before an action. Escape and "Cancel" close it without doing anything. */
export default function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  isLoading,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    // `showModal` keeps the keyboard inside the popup and dims the page.
    if (open && !dialog?.open) {
      dialog?.showModal();
    }
    if (!open && dialog?.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onCancel}
      className="m-auto w-[min(92vw,400px)] rounded-2xl border border-line bg-white p-6 text-left text-navy shadow-xl backdrop:bg-navy/60"
    >
      <h2 id={titleId} className="text-xl font-bold">
        {title}
      </h2>
      <p className="mt-2 text-base leading-normal text-muted">{message}</p>
      <div className="mt-6 flex flex-wrap justify-end gap-2.5">
        <Button variant="ghost" onClick={onCancel} disabled={isLoading}>
          Cancel
        </Button>
        <Button onClick={onConfirm} disabled={isLoading}>
          {isLoading ? "Please wait…" : confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
