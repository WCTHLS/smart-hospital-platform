import { useLayoutEffect, useRef, type KeyboardEvent, type ReactNode } from "react";

function keepFocusInDialog(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== "Tab") return;

  const dialog = event.currentTarget;
  const controls = Array.from(dialog.querySelectorAll<HTMLElement>(
    'a[href], button, input, select, textarea, summary, [tabindex]',
  )).filter((control) => control.tabIndex >= 0 && !control.matches(":disabled") &&
    control.getClientRects().length > 0 && getComputedStyle(control).visibility === "visible");
  const first = controls[0];
  const last = controls[controls.length - 1];
  const focused = document.activeElement;

  if (!first || !last) {
    event.preventDefault();
  } else if (!controls.includes(focused as HTMLElement) || (event.shiftKey ? focused === first : focused === last)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
}

export default function Modal({ title, onClose, children, className = "", open = true }: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  open?: boolean;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current!;
    const opener = document.activeElement;
    dialog.showModal();

    return () => {
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      aria-label={title}
      className={`cliniq-dialog w-[calc(100%-2rem)] max-w-2xl overflow-hidden rounded-2xl bg-white text-slate-800 shadow-2xl ${className}`}
      onKeyDown={keepFocusInDialog}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      {children}
    </dialog>
  );
}
