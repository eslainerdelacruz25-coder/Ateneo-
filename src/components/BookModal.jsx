import { useState } from 'react';
import { BookCover } from './BookCover';
import { CloseIcon } from './Icons';

const MAX_PUBLISHED_YEAR = new Date().getFullYear() + 1;
const COMMON_LANGUAGES = ['Español', 'Inglés', 'Francés', 'Portugués', 'Italiano', 'Alemán', 'Japonés'];

export function BookModal({ book, categories, onSave, onClose }) {
  const isEditing = Boolean(book);
  const [form, setForm] = useState({
    title: book?.title ?? '',
    author: book?.author ?? '',
    isbn: book?.isbn ?? '',
    published_year: book?.published_year ?? '',
    publisher: book?.publisher ?? '',
    cover_url: book?.cover_url ?? '',
    shelf_location: book?.shelf_location ?? '',
    language: book?.language ?? 'Español',
    is_featured: Boolean(book?.is_featured),
    category_id: book?.category_id ? String(book.category_id) : '',
    stock_total: book?.stock_total ?? 1,
    stock_available: book?.stock_available ?? 1,
    description: book?.description ?? '',
  });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function updateField(name, value) {
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const stockTotal = Number(form.stock_total);
    const stockAvailable = Number(form.stock_available);

    if (!form.title.trim() || !form.author.trim()) {
      setError('El título y el autor son obligatorios.');
      return;
    }
    if (!Number.isInteger(stockTotal) || stockTotal < 0 || !Number.isInteger(stockAvailable) || stockAvailable < 0) {
      setError('El stock total y disponible deben ser números enteros mayores o iguales a 0.');
      return;
    }
    if (stockAvailable > stockTotal) {
      setError('Los ejemplares disponibles no pueden superar el stock total.');
      return;
    }

    const payload = {
      title: form.title.trim(),
      author: form.author.trim(),
      isbn: form.isbn.trim() || null,
      published_year: form.published_year === '' ? null : Number(form.published_year),
      publisher: form.publisher.trim(),
      cover_url: form.cover_url.trim(),
      shelf_location: form.shelf_location.trim(),
      language: form.language.trim() || 'Español',
      is_featured: Boolean(form.is_featured),
      category_id: form.category_id === '' ? null : Number(form.category_id),
      stock_total: stockTotal,
      stock_available: stockAvailable,
      description: form.description.trim(),
    };

    setSaving(true);
    try {
      await onSave(payload);
    } catch (err) {
      setError(err.message || 'No se pudo guardar el libro.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="book-modal-title">
      <div className="modal">
        <header className="modal__header">
          <h2 id="book-modal-title">{isEditing ? 'Editar libro' : 'Nuevo libro'}</h2>
          <button type="button" className="btn btn--ghost btn--icon" onClick={onClose} aria-label="Cerrar">
            <CloseIcon size={18} />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="form-grid">
          <div className="cover-preview-row field--full">
            <BookCover
              title={form.title || 'Vista previa'}
              author={form.author || 'Autor'}
              coverUrl={form.cover_url.trim()}
              size="md"
            />
            <div className="field" style={{ flex: 1 }}>
              <label htmlFor="book-cover">URL de portada (opcional)</label>
              <input
                id="book-cover"
                type="url"
                value={form.cover_url}
                onChange={(e) => updateField('cover_url', e.target.value)}
                placeholder="https://ejemplo.com/portada.jpg"
              />
              <span className="field__hint">
                Si la dejas vacía se genera una portada editorial automáticamente.
              </span>
            </div>
          </div>

          <div className="field field--full">
            <label htmlFor="book-title">Título *</label>
            <input
              id="book-title"
              type="text"
              required
              value={form.title}
              onChange={(e) => updateField('title', e.target.value)}
              placeholder="Ej. Rayuela"
            />
          </div>

          <div className="field field--full">
            <label htmlFor="book-author">Autor *</label>
            <input
              id="book-author"
              type="text"
              required
              value={form.author}
              onChange={(e) => updateField('author', e.target.value)}
              placeholder="Ej. Julio Cortázar"
            />
          </div>

          <div className="field">
            <label htmlFor="book-category">Categoría</label>
            <select
              id="book-category"
              value={form.category_id}
              onChange={(e) => updateField('category_id', e.target.value)}
            >
              <option value="">Sin categoría</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="book-isbn">ISBN</label>
            <input
              id="book-isbn"
              type="text"
              value={form.isbn}
              onChange={(e) => updateField('isbn', e.target.value)}
              placeholder="978-..."
            />
          </div>

          <div className="field">
            <label htmlFor="book-shelf">Ubicación en estante</label>
            <input
              id="book-shelf"
              type="text"
              maxLength={100}
              value={form.shelf_location}
              onChange={(e) => updateField('shelf_location', e.target.value)}
              placeholder="Ej. Sala A · Estante 03"
            />
          </div>

          <div className="field">
            <label htmlFor="book-language">Idioma</label>
            <input
              id="book-language"
              type="text"
              list="book-languages-list"
              maxLength={60}
              value={form.language}
              onChange={(e) => updateField('language', e.target.value)}
              placeholder="Ej. Español"
            />
            <datalist id="book-languages-list">
              {COMMON_LANGUAGES.map((lang) => (
                <option key={lang} value={lang} />
              ))}
            </datalist>
          </div>

          <div className="field">
            <label htmlFor="book-year">Año de publicación</label>
            <input
              id="book-year"
              type="number"
              min={1000}
              max={MAX_PUBLISHED_YEAR}
              value={form.published_year}
              onChange={(e) => updateField('published_year', e.target.value)}
              placeholder="Ej. 1963"
            />
          </div>

          <div className="field">
            <label htmlFor="book-publisher">Editorial</label>
            <input
              id="book-publisher"
              type="text"
              value={form.publisher}
              onChange={(e) => updateField('publisher', e.target.value)}
              placeholder="Ej. Alfaguara"
            />
          </div>

          <div className="field">
            <label htmlFor="book-stock-total">Ejemplares totales *</label>
            <input
              id="book-stock-total"
              type="number"
              min={0}
              required
              value={form.stock_total}
              onChange={(e) => {
                const val = e.target.value;
                setForm((prev) => {
                  const nextTotal = val === '' ? '' : Number(val);
                  const nextAvail =
                    !isEditing && val !== ''
                      ? nextTotal
                      : prev.stock_available !== '' && nextTotal !== '' && Number(prev.stock_available) > nextTotal
                        ? nextTotal
                        : prev.stock_available;
                  return { ...prev, stock_total: val, stock_available: nextAvail };
                });
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="book-stock-avail">Disponibles *</label>
            <input
              id="book-stock-avail"
              type="number"
              min={0}
              max={form.stock_total === '' ? undefined : Number(form.stock_total)}
              required
              value={form.stock_available}
              onChange={(e) => updateField('stock_available', e.target.value)}
            />
          </div>

          <div className="field field--full">
            <label htmlFor="book-desc">Descripción</label>
            <textarea
              id="book-desc"
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              placeholder="Resumen breve o notas sobre la edición..."
            />
          </div>

          <label className="checkbox-field field--full">
            <input
              type="checkbox"
              checked={form.is_featured}
              onChange={(e) => updateField('is_featured', e.target.checked)}
            />
            <span>Marcar como libro destacado / recomendado</span>
          </label>

          {error && <div className="form-error field--full">{error}</div>}

          <div className="modal__footer field--full">
            <button type="button" className="btn btn--secondary" onClick={onClose} disabled={saving}>
              Cancelar
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Guardando...' : isEditing ? 'Guardar cambios' : 'Crear libro'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
