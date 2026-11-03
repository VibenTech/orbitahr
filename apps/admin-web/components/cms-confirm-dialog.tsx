'use client';

import { useEffect, useRef } from 'react';
import { AlertTriangle } from 'lucide-react';

interface CmsConfirmDialogProps {
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function CmsConfirmDialog({
  title,
  description,
  confirmLabel,
  cancelLabel = 'Cancel',
  destructive = false,
  onConfirm,
  onCancel,
}: CmsConfirmDialogProps) {
  const cancelButton = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    cancelButton.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCancel();
      }
      if (event.key === 'Tab' && dialog.current) {
        const buttons = dialog.current.querySelectorAll<HTMLElement>('button:not(:disabled)');
        const first = buttons[0];
        const last = buttons[buttons.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  return (
    <div className="cms-confirm-overlay" onMouseDown={(event) => { if (event.target === event.currentTarget) onCancel(); }}>
      <div ref={dialog} className="cms-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="cms-confirm-title" aria-describedby="cms-confirm-description" tabIndex={-1}>
        <div className={`cms-confirm-icon${destructive ? ' destructive' : ''}`}><AlertTriangle size={19} aria-hidden="true" /></div>
        <div className="cms-confirm-copy">
          <h2 id="cms-confirm-title">{title}</h2>
          <p id="cms-confirm-description">{description}</p>
        </div>
        <div className="cms-confirm-actions">
          <button ref={cancelButton} type="button" className="admin-btn admin-btn-ghost" onClick={onCancel}>{cancelLabel}</button>
          <button type="button" className={`admin-btn ${destructive ? 'admin-btn-danger' : 'admin-btn-primary'}`} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
