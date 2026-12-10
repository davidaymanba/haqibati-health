"use client";

import { Menu, X } from "lucide-react";
import { useRef } from "react";

import { Link } from "@/i18n/navigation";

type Props = {
  items: { href: string; label: string }[];
  labels: { open: string; close: string; title: string };
};

/**
 * Mobile navigation in a native modal <dialog>: focus trap, Escape to close and
 * inert background come from the browser. Links close the menu as they navigate.
 */
export function MobileMenu({ items, labels }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();

  return (
    <>
      <button
        type="button"
        onClick={() => dialog.current?.showModal()}
        aria-label={labels.open}
        aria-haspopup="dialog"
        className="grid size-10 place-items-center rounded-md border border-line text-foreground lg:hidden"
      >
        <Menu aria-hidden="true" className="size-5" />
      </button>
      <dialog
        ref={dialog}
        aria-label={labels.title}
        // Click on the backdrop (the dialog element itself, outside its panel) closes it.
        onClick={(event) => event.target === event.currentTarget && close()}
        className="m-0 ms-auto h-dvh max-h-none w-80 max-w-[85vw] bg-surface p-0 text-foreground backdrop:bg-black/60"
      >
        <div className="flex h-full flex-col">
          <div className="flex h-16 items-center justify-end border-b border-line px-4">
            <button
              type="button"
              onClick={close}
              aria-label={labels.close}
              autoFocus
              className="grid size-10 place-items-center rounded-md border border-line"
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </div>
          <nav aria-label={labels.title} className="flex-1 overflow-y-auto p-4">
            <ul className="space-y-1">
              {items.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={close}
                    className="block rounded-md px-3 py-3 text-lg hover:bg-surface-2"
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </dialog>
    </>
  );
}
