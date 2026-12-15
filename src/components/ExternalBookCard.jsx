import { useState } from 'react';
import { BookCover } from './BookCover';
import { BookOpenIcon, PlusIcon } from './Icons';

export function ExternalBookCard({ item, isImported, onSelect, onRead, onImport }) {
  const [importing, setImporting] = useState(false);
  const facts = [item.language, item.published_year, item.publisher].filter(Boolean).join(' · ');

  async function handleImport() {
    setImporting(true);
    try {
      await onImport(item);
    } finally {
      setImporting(false);
    }
  }

  return (
    <article
      className="book-card book-card--interactive"
      onClick={() => onSelect?.(item)}
    >
      <div className="book-card__stage">
        {item.cover_url && (
          <div
            className="book-card__stage-blur"
            style={{ backgroundImage: `url(${item.cover_url})` }}
            aria-hidden="true"
          />
        )}
        <div className="book-card__stage-scrim" aria-hidden="true" />

        <div className="book-card__stage-top">
          <span className="glass-pill">
            {item.external_source === 'gutendex' ? 'Project Gutenberg' : 'Open Library'}
          </span>
          <span
            className={`status-pill ${item.has_full_text ? 'status-pill--ok' : 'status-pill--low'}`}
          >
            <span className="status-indicator__dot" />
            {item.has_full_text ? 'Texto completo' : item.ia_id ? 'Visor' : 'Ficha'}
          </span>
        </div>

        <div className="book-card__cover-float">
          <BookCover
            title={item.title}
            author={item.author}
            coverUrl={item.cover_url}
            size="card"
          />
        </div>
      </div>

      <div className="book-card__content">
        <div className="book-card__header-block">
          <h3 className="book-card__title">{item.title}</h3>
          <p className="book-card__author">{item.author}</p>
          {facts && <p className="book-inline-meta">{facts}</p>}
        </div>

        {item.description && <p className="book-card__desc">{item.description}</p>}

        <footer className="book-card__footer" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            className="btn btn--primary btn--sm"
            onClick={() => onRead(item)}
          >
            <BookOpenIcon size={14} />
            {item.has_full_text ? 'Leer libro' : 'Ver contenido'}
          </button>

          <button
            type="button"
            className="btn btn--subtle btn--sm"
            disabled={isImported || importing}
            onClick={handleImport}
          >
            <PlusIcon size={13} />
            {isImported ? 'En catálogo' : importing ? 'Guardando...' : 'Guardar'}
          </button>
        </footer>
      </div>
    </article>
  );
}
