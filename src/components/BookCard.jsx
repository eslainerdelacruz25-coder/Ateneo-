import { BookCover } from './BookCover';
import {
  BookOpenIcon,
  EditIcon,
  MinusIcon,
  PlusIcon,
  SlidersIcon,
  StarIcon,
  TrashIcon,
} from './Icons';

export function BookCard({
  book,
  busyStock,
  onSelect,
  onRead,
  onQuickStock,
  onToggleFeatured,
  onOpenStockModal,
  onEdit,
  onDelete,
}) {
  const ratio = book.stock_total > 0 ? (book.stock_available / book.stock_total) * 100 : 0;
  const stockStatus =
    book.stock_available === 0
      ? 'out'
      : book.stock_available === 1
        ? 'low'
        : 'ok';

  const statusLabel =
    stockStatus === 'out'
      ? 'Agotado'
      : stockStatus === 'low'
        ? 'Último ejemplar'
        : 'Disponible';

  const metaLine = [book.shelf_location, book.language, book.published_year].filter(Boolean).join(' · ');
  const readingPct =
    book.total_pages > 0 ? Math.min(100, Math.round((book.current_page / book.total_pages) * 100)) : 0;
  const readingLabel =
    book.reading_status === 'completed'
      ? 'Leído'
      : book.reading_status === 'reading'
        ? readingPct > 0
          ? `Leyendo · ${readingPct}%`
          : 'Leyendo'
        : '';

  return (
    <article
      className={`book-card book-card--interactive ${book.is_featured ? 'book-card--featured' : ''}`}
      onClick={() => onSelect?.(book)}
    >
      <div className="book-card__stage">
        {book.cover_url && (
          <div
            className="book-card__stage-blur"
            style={{ backgroundImage: `url(${book.cover_url})` }}
            aria-hidden="true"
          />
        )}
        <div className="book-card__stage-scrim" aria-hidden="true" />

        <div className="book-card__stage-top">
          <span className="glass-pill">
            {book.category_name || 'Sin categoría'}
          </span>

          <button
            type="button"
            className={`glass-icon-btn ${book.is_featured ? 'glass-icon-btn--active' : ''}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleFeatured(book);
            }}
            title={book.is_featured ? 'Quitar de destacados' : 'Marcar como destacado'}
            aria-label={book.is_featured ? `Quitar ${book.title} de destacados` : `Destacar ${book.title}`}
            aria-pressed={book.is_featured}
          >
            <StarIcon size={15} filled={book.is_featured} />
          </button>
        </div>

        <div className="book-card__cover-float">
          <BookCover title={book.title} author={book.author} coverUrl={book.cover_url} size="card" />
        </div>
      </div>

      <div className="book-card__content">
        <div className="book-card__header-block">
          <h3 className="book-card__title">{book.title}</h3>
          <p className="book-card__author">{book.author}</p>
          {metaLine && <p className="book-inline-meta">{metaLine}</p>}

          {(readingLabel || book.rating > 0 || book.notes_count > 0) && (
            <div className="book-reading-badges">
              {readingLabel && (
                <span className={`reading-chip reading-chip--${book.reading_status}`}>
                  {readingLabel}
                </span>
              )}
              {book.rating > 0 && (
                <span className="rating-chip" title={`Calificación: ${book.rating} de 5`}>
                  ★ {book.rating}/5
                </span>
              )}
              {book.notes_count > 0 && (
                <span className="notes-chip">
                  {book.notes_count} {book.notes_count === 1 ? 'nota' : 'notas'}
                </span>
              )}
            </div>
          )}
        </div>

        {book.description && <p className="book-card__desc">{book.description}</p>}

        <div className="book-card__stock">
          <div className="stock-header">
            <span className={`status-pill status-pill--${stockStatus}`}>
              <span className="status-indicator__dot" />
              {statusLabel}
            </span>
            <span className="stock-numbers">
              <strong>{book.stock_available}</strong> / {book.stock_total} ej.
            </span>
          </div>
          <div
            className="stock-bar"
            role="progressbar"
            aria-valuenow={book.stock_available}
            aria-valuemin={0}
            aria-valuemax={book.stock_total}
          >
            <div
              className={`stock-bar__fill stock-bar__fill--${stockStatus}`}
              style={{ width: `${Math.min(100, Math.max(0, ratio))}%` }}
            />
          </div>
        </div>

        <footer className="book-card__footer" onClick={(e) => e.stopPropagation()}>
          <div className="book-card__primary-actions">
            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => onRead(book)}
              title="Abrir lector de la obra"
            >
              <BookOpenIcon size={14} />
              {book.reading_status === 'reading' && book.current_page > 1 ? 'Continuar' : 'Leer'}
            </button>

            <div className="stock-stepper" role="group" aria-label="Control rápido de ejemplares">
              <button
                type="button"
                className="stock-stepper__btn"
                disabled={busyStock || book.stock_available <= 0}
                onClick={() => onQuickStock(book, -1)}
                title="Registrar préstamo (−1 disponible)"
                aria-label={`Prestar ${book.title}`}
              >
                <MinusIcon size={13} />
              </button>
              <button
                type="button"
                className="stock-stepper__btn"
                disabled={busyStock || book.stock_available >= book.stock_total}
                onClick={() => onQuickStock(book, 1)}
                title="Registrar devolución (+1 disponible)"
                aria-label={`Devolver ${book.title}`}
              >
                <PlusIcon size={13} />
              </button>
            </div>
          </div>

          <div className="book-card__record-controls">
            <button
              type="button"
              className="btn btn--ghost btn--icon"
              onClick={() => onOpenStockModal(book)}
              title="Ajustar inventario"
              aria-label={`Ajustar stock de ${book.title}`}
            >
              <SlidersIcon size={14} />
            </button>
            <button
              type="button"
              className="btn btn--ghost btn--icon"
              onClick={() => onEdit(book)}
              title="Editar ficha"
              aria-label={`Editar ${book.title}`}
            >
              <EditIcon size={14} />
            </button>
            <button
              type="button"
              className="btn btn--danger-ghost btn--icon"
              onClick={() => onDelete(book)}
              title="Eliminar obra"
              aria-label={`Eliminar ${book.title}`}
            >
              <TrashIcon size={14} />
            </button>
          </div>
        </footer>
      </div>
    </article>
  );
}
