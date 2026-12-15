import { useState } from 'react';
import { BrandLogoIcon, CloseIcon, MoonIcon, SunIcon } from './Icons';

const LOGO_OPTIONS = [
  { id: 'book', label: 'Libro' },
  { id: 'columns', label: 'Ateneo' },
  { id: 'feather', label: 'Pluma' },
  { id: 'bookmark', label: 'Marcapáginas' },
  { id: 'sparkles', label: 'Sello' },
];

const PALETTE_OPTIONS = [
  { id: 'walnut', label: 'Nogal & espresso', swatch: '#5e3a22', secondary: '#a67638' },
  { id: 'cognac', label: 'Coñac & cuero', swatch: '#7a4624', secondary: '#c49363' },
  { id: 'cacao', label: 'Cacao & arena', swatch: '#432b1d', secondary: '#9c7a58' },
  { id: 'terracotta', label: 'Terracota & bronce', swatch: '#7d3f2b', secondary: '#b88456' },
];

export function SettingsModal({ settings, onSave, onClose }) {
  const [form, setForm] = useState({ ...settings });
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    if (!form.library_name.trim()) {
      setError('El nombre de la biblioteca es obligatorio.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        library_name: form.library_name.trim(),
        library_subtitle: form.library_subtitle.trim(),
        logo_icon: form.logo_icon,
        theme_mode: form.theme_mode,
        accent_palette: form.accent_palette,
        font_style: form.font_style,
      });
    } catch (err) {
      setError(err.message || 'No se pudieron guardar los cambios.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="settings-modal-title">
      <div className="modal">
        <header className="modal__header">
          <h2 id="settings-modal-title">Personalizar biblioteca</h2>
          <button type="button" className="btn btn--ghost btn--icon" onClick={onClose} aria-label="Cerrar">
            <CloseIcon size={18} />
          </button>
        </header>

        <form onSubmit={handleSubmit} className="form-grid">
          <div className="field field--full">
            <label htmlFor="lib-name">Nombre de la biblioteca *</label>
            <input
              id="lib-name"
              type="text"
              required
              maxLength={60}
              value={form.library_name}
              onChange={(e) => setForm((p) => ({ ...p, library_name: e.target.value }))}
              placeholder="Ej. Biblioteca Central, Casa del Libro..."
            />
          </div>

          <div className="field field--full">
            <label htmlFor="lib-subtitle">Subtítulo o lema</label>
            <input
              id="lib-subtitle"
              type="text"
              maxLength={140}
              value={form.library_subtitle}
              onChange={(e) => setForm((p) => ({ ...p, library_subtitle: e.target.value }))}
              placeholder="Ej. Acervo personal, préstamos y catálogo editorial"
            />
          </div>

          <div className="field field--full">
            <label>Emblema / Logotipo</label>
            <div className="option-pills">
              {LOGO_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  className={`choice-pill ${form.logo_icon === opt.id ? 'choice-pill--active' : ''}`}
                  onClick={() => setForm((p) => ({ ...p, logo_icon: opt.id }))}
                >
                  <BrandLogoIcon name={opt.id} size={16} />
                  <span>{opt.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field field--full">
            <label>Paleta editorial</label>
            <div className="palette-grid">
              {PALETTE_OPTIONS.map((pal) => (
                <button
                  key={pal.id}
                  type="button"
                  className={`palette-card ${form.accent_palette === pal.id ? 'palette-card--active' : ''}`}
                  onClick={() => setForm((p) => ({ ...p, accent_palette: pal.id }))}
                >
                  <span className="palette-dots">
                    <span className="palette-dot" style={{ background: pal.swatch }} />
                    <span className="palette-dot" style={{ background: pal.secondary }} />
                  </span>
                  <span>{pal.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label>Ambiente de fondo</label>
            <div className="segmented">
              <button
                type="button"
                className={`segmented__btn ${form.theme_mode === 'dark' ? 'segmented__btn--active' : ''}`}
                onClick={() => setForm((p) => ({ ...p, theme_mode: 'dark' }))}
              >
                <MoonIcon size={15} />
                Espresso oscuro
              </button>
              <button
                type="button"
                className={`segmented__btn ${form.theme_mode === 'light' ? 'segmented__btn--active' : ''}`}
                onClick={() => setForm((p) => ({ ...p, theme_mode: 'light' }))}
              >
                <SunIcon size={15} />
                Arena tostada
              </button>
            </div>
          </div>

          <div className="field">
            <label>Tipografía de títulos</label>
            <div className="segmented">
              <button
                type="button"
                className={`segmented__btn ${form.font_style === 'editorial' ? 'segmented__btn--active' : ''}`}
                onClick={() => setForm((p) => ({ ...p, font_style: 'editorial' }))}
              >
                Editorial Serif
              </button>
              <button
                type="button"
                className={`segmented__btn ${form.font_style === 'modern' ? 'segmented__btn--active' : ''}`}
                onClick={() => setForm((p) => ({ ...p, font_style: 'modern' }))}
              >
                Moderna Sans
              </button>
            </div>
          </div>

          {error && <div className="form-error field--full">{error}</div>}

          <div className="modal__footer field--full">
            <button type="button" className="btn btn--secondary" onClick={onClose} disabled={saving}>
              Cancelar
            </button>
            <button type="submit" className="btn btn--primary" disabled={saving}>
              {saving ? 'Guardando...' : 'Guardar personalización'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
