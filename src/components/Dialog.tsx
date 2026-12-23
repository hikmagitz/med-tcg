"use client";
import { useEffect, useRef } from "react";

export function Dialog({ children, onClose, label, wide }: { children: React.ReactNode; onClose?: () => void; label: string; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (!el.open) el.showModal();
    return () => el.close();
  }, []);
  return (
    <dialog
      ref={ref} aria-label={label} className={wide ? "wide" : undefined}
      onCancel={(e) => { e.preventDefault(); onClose?.(); }}
      onClick={(e) => { if (e.target === ref.current) onClose?.(); }}
    >
      <div className="dialog-body">{children}</div>
    </dialog>
  );
}
