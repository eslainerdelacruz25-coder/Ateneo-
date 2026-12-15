import { useState } from 'react';
import { CloseIcon } from './Icons';

export function CategoryModal({ category, onSave, onClose }) {
  const isEditing = Boolean(category);
  const [name, setName] = useState(category?.name ?? '');
  const [description, setDescription] = useState(category?.description ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!name.trim()) {
      setError('El nombre de la categoría es obligatorio.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        name: name.trim(),
        description: description.trim(),
      });
    } catch (err) {
      setError(err.message || 'No se pudo guardar la categoría.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="cat-modal-title">
      <div className="modal modal--sm">
        <header className="modal__header">
          <h2 id="cat-modal-title">{isEditing ? 'Editar categoría' : 'Nueva categoría'}</h2>
          <button type="button" className="btn btn--ghost btn--icon" onClick={onClose} aria-label="Cerrar">
            <CloseIcon size={18} />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="form-grid">
          <div className="field field--full">
            <label htmlFor="cat-name">Nombre *</label>
            <input
              id="cat-name"
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Filosofía"
            />
          </div>

          <div className="field field--full">
            <label htmlFor="cat-desc">Descripción</label>
            <textarea
              id="cat-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Breve descripción del tipo de obras incluidas..."
            />
          </div>

          {error && <div className="form-error field--full">{error}</div>}

          <div className="modal__footer field--full">
            <button type="button" className="btn btn--secondary" onClick={onClose} disabled={saving}>
              Cancelar
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear categoría'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
