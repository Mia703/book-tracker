"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

type SheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: React.ReactNode;
  /** Read out by screen readers when the sheet opens. */
  description?: string;
  side?: "right" | "bottom";
  /** Pinned to the bottom of the sheet, e.g. Save and Cancel. */
  footer?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
};

/**
 * A panel that slides in from the right (or up from the bottom on phones).
 * Radix handles the focus trap, Escape to close, and returning focus to the
 * button that opened it.
 */
export function Sheet({
  open,
  onOpenChange,
  title,
  description,
  side = "right",
  footer,
  children,
  className,
}: SheetProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="bg-overlay data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 fixed inset-0 z-40" />
        <Dialog.Content
          className={cn(
            "bg-page text-ink data-[state=closed]:animate-out data-[state=open]:animate-in fixed z-50 flex flex-col shadow-xl",
            side === "right" &&
              "border-line data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right inset-y-0 right-0 h-full w-full border-l sm:max-w-md",
            side === "bottom" &&
              "border-line data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom inset-x-0 bottom-0 max-h-[90dvh] rounded-t-2xl border-t",
            className,
          )}
        >
          <div className="bg-surface border-line flex items-center gap-2 border-b px-4 py-3 sm:rounded-none">
            <Dialog.Title className="mr-auto font-serif text-xl">{title}</Dialog.Title>
            <Dialog.Close className="btn btn-icon" aria-label="Close">
              <X aria-hidden size={18} />
            </Dialog.Close>
          </div>
          <Dialog.Description className="sr-only">
            {description ?? (typeof title === "string" ? title : "")}
          </Dialog.Description>
          <div className="flex-1 overflow-y-auto px-4 py-4">{children}</div>
          {footer && <div className="bg-surface border-line flex gap-2 border-t px-4 py-3">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

type ConfirmProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  children: React.ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  busy?: boolean;
};

/** A small centred dialog for "are you sure?" questions. */
export function ConfirmDialog({ open, onOpenChange, title, children, confirmLabel, onConfirm, busy }: ConfirmProps) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="bg-overlay fixed inset-0 z-40" />
        <Dialog.Content
          role="alertdialog"
          className="bg-surface text-ink border-line fixed top-1/2 left-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border p-5 shadow-xl"
        >
          <Dialog.Title className="font-serif text-xl">{title}</Dialog.Title>
          <Dialog.Description asChild>
            <div className="text-muted mt-2 text-sm">{children}</div>
          </Dialog.Description>
          <div className="mt-5 flex justify-end gap-2">
            <Dialog.Close className="btn">Cancel</Dialog.Close>
            <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={busy}>
              {busy ? "Deleting…" : confirmLabel}
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
