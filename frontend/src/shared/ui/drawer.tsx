'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './icon';

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  /** 'start' slides in from the reading-start edge (right in RTL); 'bottom' is a sheet. */
  placement?: 'start' | 'bottom';
  footer?: ReactNode;
  children: ReactNode;
};

const panel = {
  start: 'inset-y-0 start-0 w-[86%] max-w-sm',
  bottom: 'inset-x-0 bottom-0 max-h-[88vh] rounded-t-lg',
} as const;

export default function Drawer({ open, onClose, title, placement = 'start', footer, children }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <div className="absolute inset-0 bg-light-on-surface/50" onClick={onClose} aria-hidden="true" />
      <div className={`absolute ${panel[placement]} bg-light-surface-bright flex flex-col shadow-xl`}>
        <div className="flex items-center justify-between px-gutter-md py-3 border-b border-sand-muted">
          <h2 className="font-title text-title-md">{title}</h2>
          <button ref={closeRef} type="button" onClick={onClose} aria-label="بستن" className="w-9 h-9 rounded-full hover:bg-sand-cream flex items-center justify-center">
            <Icon name="close" className="text-title-lg" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-gutter-md">{children}</div>
        {footer && <div className="p-gutter-md border-t border-sand-muted">{footer}</div>}
      </div>
    </div>
  );
}
