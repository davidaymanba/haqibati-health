"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { UnsavedScopeProvider } from "./unsaved";

/**
 * Modal on the native <dialog>: focus trap, Escape and inert background come from the browser.
 */
export function Dialog({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const t = useTranslations("Admin");
  // Editors inside register here when dirty: closing then asks before discarding.
  const [scope] = useState(() => new Set<symbol>());
  const requestClose = () => {
    if (scope.size > 0 && !window.confirm(t("unsavedLeave"))) return;
    onClose();
  };
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        // Escape: keep the dialog open, then close through the same check as ✕.
        e.preventDefault();
        requestClose();
      }}
      aria-labelledby="admin-dialog-title"
      className={`m-auto w-[calc(100%-2rem)] rounded-lg border border-line bg-surface p-0 text-foreground backdrop:bg-black/60 ${wide ? "max-w-3xl" : "max-w-lg"}`}
    >
      {open ? (
        <div>
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
            <h2 id="admin-dialog-title" className="font-semibold">
              {title}
            </h2>
            <button
              type="button"
              onClick={requestClose}
              aria-label={t("close")}
              className="rounded p-1 text-muted hover:text-foreground"
            >
              <X aria-hidden className="size-4" />
            </button>
          </div>
          <div className="max-h-[75dvh] overflow-y-auto p-5">
            <UnsavedScopeProvider scope={scope}>{children}</UnsavedScopeProvider>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
