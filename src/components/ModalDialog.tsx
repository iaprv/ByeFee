import { X } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';

const EXIT_MS = 160;

interface ModalDialogProps {
  title: string;
  onClose: () => void;
  /** Return false to block closing (for example, to show a "Discard this?" confirmation). */
  onBeforeClose?: () => boolean;
  /** Use fixed header + flex column body so callers can manage their own scroll area and footer. */
  flush?: boolean;
  children: React.ReactNode;
}

export function ModalDialog({
  title,
  onClose,
  onBeforeClose,
  flush = false,
  children,
}: ModalDialogProps) {
  const ref = useRef<HTMLDialogElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const onBeforeCloseRef = useRef(onBeforeClose);
  onBeforeCloseRef.current = onBeforeClose;
  const closingRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const [closing, setClosing] = useState(false);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
    if (onBeforeCloseRef.current && onBeforeCloseRef.current() === false) {
      return;
    }
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      if (ref.current?.open) ref.current.close();
      onCloseRef.current();
      return;
    }
    closingRef.current = true;
    setClosing(true);
    exitTimerRef.current = window.setTimeout(() => {
      exitTimerRef.current = null;
      if (ref.current?.open) ref.current.close();
      onCloseRef.current();
    }, EXIT_MS);
  }, []);

  useEffect(() => {
    const dialog = ref.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    if (dialog && !dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
      document.body.style.overflow = prevOverflow;
      if (dialog?.open) {
        dialog.close();
      }
    };
  }, []);

  const handleCancel = (e: React.SyntheticEvent<HTMLDialogElement>) => {
    e.preventDefault();
    requestClose();
  };

  const handleBackdropClick = (e: React.MouseEvent<HTMLDialogElement>) => {
    const dialog = ref.current;
    if (!dialog || e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    const clickedInside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (!clickedInside) {
      requestClose();
    }
  };

  if (flush) {
    return (
      <dialog
        ref={ref}
        data-closing={closing ? 'true' : undefined}
        onCancel={handleCancel}
        onClick={handleBackdropClick}
        aria-label={title}
        className="modal-dialog-surface m-auto w-[min(29rem,94vw)] max-h-[min(90dvh,calc(100dvh-20px))] open:flex open:flex-col overflow-hidden rounded-[24px] p-0 bg-white text-black border border-black/12"
      >
        <div className="shrink-0 flex items-center justify-between gap-2 pl-4 sm:pl-6 pr-2 pt-3 pb-2.5 border-b border-black/10">
          <h2 className="font-display font-bold text-[20px] sm:text-[23px] tracking-[-0.025em] text-black leading-tight min-w-0">
            {title}
          </h2>
          <button
            type="button"
            onClick={requestClose}
            aria-label="Close"
            className="shrink-0 w-11 h-11 flex items-center justify-center rounded-full text-black/75 hover:text-black hover:bg-black/[0.06] active:scale-95 transition-all duration-150 cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
        {children}
      </dialog>
    );
  }

  return (
    <dialog
      ref={ref}
      data-closing={closing ? 'true' : undefined}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      aria-label={title}
      className="modal-dialog-surface m-auto w-[min(29rem,94vw)] max-h-[90dvh] overflow-y-auto rounded-[24px] p-5 sm:p-7 bg-white text-black border border-black/12"
    >
      <button
        type="button"
        onClick={requestClose}
        aria-label="Close"
        className="absolute right-2.5 top-2.5 sm:right-3 sm:top-3 w-11 h-11 flex items-center justify-center rounded-full text-black/75 hover:text-black hover:bg-black/[0.06] active:scale-95 transition-all duration-150 cursor-pointer"
      >
        <X className="w-5 h-5" aria-hidden="true" />
      </button>
      <h2 className="font-display font-bold text-[22px] sm:text-[24px] tracking-[-0.025em] text-black mb-4 pr-10">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
