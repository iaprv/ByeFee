import { X } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';

const EXIT_MS = 160;

interface ModalDialogProps {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function ModalDialog({ title, onClose, children }: ModalDialogProps) {
  const ref = useRef<HTMLDialogElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const closingRef = useRef(false);
  const exitTimerRef = useRef<number | null>(null);
  const [closing, setClosing] = useState(false);

  const requestClose = useCallback(() => {
    if (closingRef.current) return;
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

  return (
    <dialog
      ref={ref}
      data-closing={closing ? 'true' : undefined}
      onCancel={handleCancel}
      onClick={handleBackdropClick}
      aria-label={title}
      className="modal-dialog-surface m-auto w-[min(28rem,94vw)] max-h-[90dvh] overflow-y-auto rounded-[24px] p-5 sm:p-7 bg-white/95 text-black border border-black/10"
    >
      <button
        type="button"
        onClick={requestClose}
        aria-label="Close"
        className="absolute right-3.5 top-3.5 sm:right-4 sm:top-4 p-2 rounded-full text-black/75 hover:text-black hover:bg-black/[0.06] active:scale-90 transition-all duration-150 cursor-pointer"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
      <h2 className="font-display font-bold text-[24px] tracking-[-0.025em] text-black mb-5 pr-8">
        {title}
      </h2>
      {children}
    </dialog>
  );
}
