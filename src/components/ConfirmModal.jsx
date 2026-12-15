import { useState } from 'react';
import { CloseIcon } from './Icons';

export function ConfirmModal({ title, message, confirmLabel = 'Eliminar', onConfirm, onClose }) {
  const [busy, setBusy] = useState(false);

  async function handleConfirm() {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="confirm-modal-title">
      <div className="modal modal--sm">
        <header className="modal__header">
          <h2 id="confirm-modal-title">{title}</h2>
          <button type="button" className="btn btn--ghost btn--icon" onClick={onClose} aria-label="Cerrar">
            <CloseIcon size={18} />
          </button>
        </header>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.94rem' }}>{message}</p>

        <div className="modal__footer">
          <button type="button" className="btn btn--secondary" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className="btn btn--danger" onClick={handleConfirm} disabled={busy}>
            {busy ? 'Eliminando...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
