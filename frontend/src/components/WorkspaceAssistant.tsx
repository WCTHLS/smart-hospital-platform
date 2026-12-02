import { useSyncExternalStore, type ReactNode } from "react";
import { Sparkles, X } from "lucide-react";
import Modal from "./Modal";

const wideViewport = "(min-width: 1536px)";

function subscribe(listener: () => void) {
  const media = window.matchMedia(wideViewport);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

function isWide() {
  return window.matchMedia(wideViewport).matches;
}

export function AssistantButton({ title, onClick }: { title: string; onClick: () => void }) {
  return (
    <button type="button" aria-haspopup="dialog" onClick={onClick} className="btn ghost min-h-11 2xl:hidden">
      <Sparkles size={16} aria-hidden="true" /> {title}
    </button>
  );
}

export default function WorkspaceAssistant({ title, open, onClose, children, docked = true }: {
  title: string;
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  docked?: boolean;
}) {
  const wide = useSyncExternalStore(subscribe, isWide, () => false);

  if (wide) {
    return docked && <aside aria-label={title} className="min-w-0 self-start">{children}</aside>;
  }

  return (
    <Modal title={title} open={open} onClose={onClose} className="!max-w-lg">
      <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        <button type="button" aria-label={`Close ${title}`} onClick={onClose} className="grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100">
          <X size={20} />
        </button>
      </div>
      <div className="min-h-0 overflow-y-auto overscroll-contain p-3 sm:p-4">{children}</div>
    </Modal>
  );
}
