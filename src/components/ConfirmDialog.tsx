import type { ReactNode } from 'react';
import { Modal, Button, ModalClose } from './ui';
import { cn } from '../lib/format';

export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel = 'Cancel',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  body: ReactNode;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal open={open} onClose={busy ? () => {} : onCancel} dismissible={!busy} className="max-w-md">
      <div className="flex items-start justify-between gap-3 px-6 pt-6 pb-2">
        <h2 className="font-display text-lg font-semibold text-white">{title}</h2>
        <ModalClose onClick={onCancel} disabled={busy} />
      </div>
      <div className="px-6 pb-5 text-sm leading-relaxed text-zinc-400">{body}</div>
      <div className="flex justify-end gap-2.5 border-t border-white/6 bg-white/[0.02] px-6 py-4">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </Button>
        <Button
          variant={danger ? 'danger' : 'primary'}
          onClick={onConfirm}
          loading={busy}
          className={cn(danger && 'bg-rose-500/20')}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
