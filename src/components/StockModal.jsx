import { useState } from 'react';
import { CloseIcon } from './Icons';

export function StockModal({ book, onSave, onClose }) {
  const [stockTotal, setStockTotal] = useState(String(book.stock_total));
  const [stockAvailable, setStockAvailable] = useState(String(book.stock_available));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const total = Number(stockTotal);
    const available = Number(stockAvailable);

    if (!Number.isInteger(total) || total < 0 || !Number.isInteger(available) || available < 0) {
      setError('Ingresa números enteros mayores o iguales a 0.');
      return;
    }
    if (available > total) {
      setError('Los ejemplares disponibles no pueden superar el total.');
      return;
    }

    setSaving(true);
    try {
      await onSave({ stock_total: total, stock_available: available });
    } catch (err) {
      setError(err.message || 'No se pudo actualizar el stock.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="stock-modal-title">
      <div className="modal modal--sm">
        <header className="modal__header">
          <h2 id="stock-modal-title">Ajustar stock</h2>
          <button type="button" className="btn btn--ghost btn--icon" onClick={onClose} aria-label="Cerrar">
            <CloseIcon size={18} />
          </button>
        </header>

        <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
          <strong>{book.title}</strong> — {book.author}
        </p>

        <form onSubmit={handleSubmit} className="form-grid">
          <div className="field">
            <label htmlFor="stock-total-input">Ejemplares totales</label>
            <input
              id="stock-total-input"
              type="number"
              min={0}
              required
              value={stockTotal}
              onChange={(e) => setStockTotal(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="stock-available-input">Disponibles</label>
            <input
              id="stock-available-input"
              type="number"
              min={0}
              max={stockTotal === '' ? undefined : Number(stockTotal)}
              required
              value={stockAvailable}
              onChange={(e) => setStockAvailable(e.target.value)}
            />
          </div>

          <p className="field__hint field--full">
            En préstamo actualmente: {Math.max(0, Number(stockTotal || 0) - Number(stockAvailable || 0))} ejemplar(es).
          </p>

          {error && <div className="form-error field--full">{error}</div>}

          <div className="modal__footer field--full">
            <button type="button" className="btn btn--secondary" onClick={onClose} disabled={saving}>
              Cancelar
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Guardando...' : 'Actualizar stock'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
