import { useEffect, useState } from 'react';
import { booksApi, exploreApi } from '../services/api';
import { BookCover } from './BookCover';
import {
  BookOpenIcon,
  CloseIcon,
  EditIcon,
  ExternalLinkIcon,
  MinusIcon,
  PlusIcon,
  SlidersIcon,
  StarIcon,
  TrashIcon,
} from './Icons';

const READING_STATUS_OPTIONS = [
  { id: 'unread', label: 'Por leer' },
  { id: 'reading', label: 'Leyendo' },
  { id: 'completed', label: 'Leído' },
];

function getInitials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'A';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function BookDetailPanel({
  target,
  busyStock,
  isImportedExternal = false,
  onClose,
  onRead,
  onQuickStock,
  onToggleFeatured,
  onOpenStockModal,
  onEdit,
  onDelete,
  onImportExternal,
  onReadingChanged,
}) {
  // target: { kind: 'local', book } | { kind: 'external', book }
  const book = target.book;
  const isLocal = target.kind === 'local';

  const [enriched, setEnriched] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(true);
  const [failedAuthorPhoto, setFailedAuthorPhoto] = useState('');
  const [importing, setImporting] = useState(false);

  // Reading & review state (local books)
  const [reviewDraft, setReviewDraft] = useState(book.personal_review || '');
  const [savingReview, setSavingReview] = useState(false);
  const [reviewSavedMsg, setReviewSavedMsg] = useState(false);

  // Notes state (local books)
  const [notes, setNotes] = useState([]);
  const [noteQuote, setNoteQuote] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [notePage, setNotePage] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = isLocal
          ? await booksApi.getDetails(book.id)
          : await exploreApi.getDetails({
              title: book.title,
              author: book.author,
              cover_url: book.cover_url,
              source: book.external_source,
              id: book.external_id,
            });
        if (!cancelled) {
          setEnriched(res.data || null);
        }
      } catch {
        if (!cancelled) setEnriched(null);
      } finally {
        if (!cancelled) setLoadingDetails(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLocal, book.id, book.title, book.author, book.cover_url, book.external_source, book.external_id]);

  useEffect(() => {
    if (!isLocal) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const res = await booksApi.listNotes(book.id);
        if (!cancelled) setNotes(res.data || []);
      } catch {
        // Ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLocal, book.id]);

  async function handleReadingPatch(patch) {
    if (!isLocal) return;
    try {
      await booksApi.updateReading(book.id, patch);
      onReadingChanged?.();
    } catch {
      // Handled silently or via refresh
    }
  }

  async function handleSaveReview(e) {
    e.preventDefault();
    setSavingReview(true);
    try {
      await booksApi.updateReading(book.id, { personal_review: reviewDraft });
      setReviewSavedMsg(true);
      onReadingChanged?.();
      setTimeout(() => setReviewSavedMsg(false), 2200);
    } finally {
      setSavingReview(false);
    }
  }

  async function handleCreateNote(e) {
    e.preventDefault();
    if (!noteBody.trim() && !noteQuote.trim()) return;
    setSavingNote(true);
    try {
      const res = await booksApi.createNote(book.id, {
        quote: noteQuote.trim(),
        note: noteBody.trim(),
        page_number: notePage === '' ? null : Number(notePage),
      });
      setNotes((prev) => [res.data, ...prev]);
      setNoteQuote('');
      setNoteBody('');
      setNotePage('');
      onReadingChanged?.();
    } finally {
      setSavingNote(false);
    }
  }

  async function handleDeleteNote(noteId) {
    try {
      await booksApi.deleteNote(book.id, noteId);
      setNotes((prev) => prev.filter((n) => n.id !== noteId));
      onReadingChanged?.();
    } catch {
      // Ignore
    }
  }

  async function handleImport() {
    if (!onImportExternal) return;
    setImporting(true);
    try {
      await onImportExternal({
        ...book,
        cover_url: resolvedCover || book.cover_url,
        description: resolvedDescription || book.description,
      });
    } finally {
      setImporting(false);
    }
  }

  const resolvedCover = enriched?.cover_url || book.cover_url || '';
  const resolvedDescription = enriched?.description || book.description || '';
  const subjects = enriched?.subjects?.length ? enriched.subjects : book.subjects || [];
  const excerpts = enriched?.excerpts || [];
  const authorInfo = enriched?.author_info || null;
  const authorPhoto =
    authorInfo?.photo_url && failedAuthorPhoto !== authorInfo.photo_url
      ? authorInfo.photo_url
      : '';

  const stockStatus = isLocal
    ? book.stock_available === 0
      ? 'out'
      : book.stock_available === 1
        ? 'low'
        : 'ok'
    : book.has_full_text
      ? 'ok'
      : 'low';

  const statusLabel = isLocal
    ? stockStatus === 'out'
      ? 'Agotado'
      : stockStatus === 'low'
        ? 'Último ejemplar'
        : 'Disponible'
    : book.has_full_text
      ? 'Texto completo'
      : 'Vista previa / ficha';

  const hasProgress = isLocal && book.total_pages > 0 && book.current_page >= 1;
  const progressPct = hasProgress
    ? Math.min(100, Math.round((book.current_page / book.total_pages) * 100))
    : 0;

  const lifeSpan = [authorInfo?.birth_date, authorInfo?.death_date].filter(Boolean).join(' – ');

  return (
    <div
      className="drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-panel-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="detail-drawer">
        <header className="detail-drawer__header">
          <span className="category-eyebrow">
            {isLocal
              ? book.category_name || 'Ficha de catálogo'
              : book.external_source === 'gutendex'
                ? 'Project Gutenberg'
                : 'Open Library'}
          </span>

          <div className="detail-drawer__header-actions">
            {isLocal && (
              <button
                type="button"
                className={`star-btn ${book.is_featured ? 'star-btn--active' : ''}`}
                onClick={() => onToggleFeatured(book)}
                title={book.is_featured ? 'Quitar de destacados' : 'Marcar como destacado'}
                aria-label="Alternar destacado"
              >
                <StarIcon size={16} filled={book.is_featured} />
              </button>
            )}
            <button
              type="button"
              className="btn btn--ghost btn--icon"
              onClick={onClose}
              aria-label="Cerrar panel de información"
            >
              <CloseIcon size={18} />
            </button>
          </div>
        </header>

        <div className="detail-drawer__body">
          {/* Hero: Large Cover + Title + Author + Primary CTA */}
          <section className="detail-hero">
            <BookCover
              title={book.title}
              author={book.author}
              coverUrl={resolvedCover}
              size="lg"
            />
            <div className="detail-hero__info">
              <span className={`status-indicator status-indicator--${stockStatus}`}>
                <span className="status-indicator__dot" />
                {statusLabel}
              </span>
              <h2 id="detail-panel-title">{book.title}</h2>
              <p className="detail-hero__author">{book.author}</p>

              <div className="detail-hero__actions">
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => onRead(target)}
                >
                  <BookOpenIcon size={14} />
                  {isLocal && book.current_page > 1
                    ? `Continuar en pág. ${book.current_page}`
                    : book.has_full_text
                      ? 'Leer libro'
                      : 'Leer / ver contenido'}
                </button>

                {!isLocal && onImportExternal && (
                  <button
                    type="button"
                    className="btn btn--secondary btn--sm"
                    disabled={isImportedExternal || importing}
                    onClick={handleImport}
                  >
                    <PlusIcon size={13} />
                    {isImportedExternal
                      ? 'En tu catálogo'
                      : importing
                        ? 'Guardando...'
                        : 'Guardar en catálogo'}
                  </button>
                )}
              </div>
            </div>
          </section>

          {/* Personal Reading Progress, Rating & Review */}
          {isLocal && (
            <section className="detail-reading-box">
              <div className="detail-reading-box__row">
                <span className="detail-section__title">Mi lectura</span>
                <div className="rating-stars" role="group" aria-label="Calificación del libro">
                  {[1, 2, 3, 4, 5].map((star) => {
                    const active = (book.rating || 0) >= star;
                    return (
                      <button
                        key={star}
                        type="button"
                        className={`rating-star-btn ${active ? 'rating-star-btn--active' : ''}`}
                        onClick={() =>
                          handleReadingPatch({ rating: book.rating === star ? 0 : star })
                        }
                        title={book.rating === star ? 'Quitar calificación' : `Calificar ${star} de 5`}
                        aria-label={`${star} estrellas`}
                      >
                        <StarIcon size={15} filled={active} />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="segmented">
                {READING_STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`segmented__btn ${
                      (book.reading_status || 'unread') === opt.id ? 'segmented__btn--active' : ''
                    }`}
                    onClick={() => handleReadingPatch({ reading_status: opt.id })}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {hasProgress && (
                <div className="detail-progress">
                  <div className="stock-header">
                    <span className="stock-label">Progreso de lectura</span>
                    <span className="stock-numbers">
                      Pág. <strong>{book.current_page}</strong> de {book.total_pages} ({progressPct}%)
                    </span>
                  </div>
                  <div className="stock-bar">
                    <div
                      className="stock-bar__fill stock-bar__fill--ok"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              )}

              <form onSubmit={handleSaveReview} className="review-form">
                <label htmlFor="personal-review-input" className="detail-section__title">
                  Reseña personal
                </label>
                <textarea
                  id="personal-review-input"
                  rows={2}
                  value={reviewDraft}
                  onChange={(e) => setReviewDraft(e.target.value)}
                  placeholder="Escribe tus impresiones, valoración o resumen personal..."
                />
                <div className="review-form__actions">
                  {reviewSavedMsg && <span className="field__hint">Reseña guardada.</span>}
                  <button
                    type="submit"
                    className="btn btn--secondary btn--sm"
                    disabled={savingReview || reviewDraft === (book.personal_review || '')}
                  >
                    {savingReview ? 'Guardando...' : 'Guardar reseña'}
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* Local Stock Controls */}
          {isLocal && (
            <section className="detail-stock-box">
              <div className="stock-header">
                <span className="stock-label">Existencias en sala</span>
                <span className="stock-numbers">
                  <strong>{book.stock_available}</strong> de {book.stock_total} ejemplares disponibles
                </span>
              </div>
              <div className="stock-bar">
                <div
                  className={`stock-bar__fill stock-bar__fill--${stockStatus}`}
                  style={{
                    width: `${
                      book.stock_total > 0
                        ? Math.min(100, Math.round((book.stock_available / book.stock_total) * 100))
                        : 0
                    }%`,
                  }}
                />
              </div>
              <div className="detail-stock-actions">
                <button
                  type="button"
                  className="btn btn--subtle btn--sm"
                  disabled={busyStock || book.stock_available <= 0}
                  onClick={() => onQuickStock(book, -1)}
                >
                  <MinusIcon size={13} />
                  Prestar
                </button>
                <button
                  type="button"
                  className="btn btn--subtle btn--sm"
                  disabled={busyStock || book.stock_available >= book.stock_total}
                  onClick={() => onQuickStock(book, 1)}
                >
                  <PlusIcon size={13} />
                  Devolver
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => onOpenStockModal(book)}
                >
                  <SlidersIcon size={13} />
                  Ajustar
                </button>
              </div>
            </section>
          )}

          {/* Notes & Quotes for local books */}
          {isLocal && (
            <section className="detail-section">
              <h3 className="detail-section__title">Notas y citas ({notes.length})</h3>

              <form onSubmit={handleCreateNote} className="note-form">
                <textarea
                  rows={2}
                  value={noteQuote}
                  onChange={(e) => setNoteQuote(e.target.value)}
                  placeholder="Cita destacada del libro (opcional)..."
                />
                <div className="note-form__row">
                  <input
                    type="text"
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    placeholder="Añade una nota o reflexión..."
                  />
                  <input
                    type="number"
                    min={1}
                    value={notePage}
                    onChange={(e) => setNotePage(e.target.value)}
                    placeholder="Pág."
                    className="note-form__page"
                    aria-label="Número de página"
                  />
                  <button
                    type="submit"
                    className="btn btn--primary btn--sm"
                    disabled={savingNote || (!noteBody.trim() && !noteQuote.trim())}
                  >
                    <PlusIcon size={13} />
                    Guardar
                  </button>
                </div>
              </form>

              {notes.length > 0 && (
                <div className="notes-list">
                  {notes.map((n) => (
                    <article key={n.id} className="note-item">
                      <div className="note-item__top">
                        <span className="field__hint">
                          {n.page_number ? `Página ${n.page_number}` : 'Nota general'}
                        </span>
                        <button
                          type="button"
                          className="btn btn--danger-ghost btn--icon"
                          onClick={() => handleDeleteNote(n.id)}
                          aria-label="Eliminar nota"
                        >
                          <TrashIcon size={13} />
                        </button>
                      </div>
                      {n.quote && <blockquote className="note-item__quote">“{n.quote}”</blockquote>}
                      {n.note && <p className="note-item__body">{n.note}</p>}
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Bibliographic Facts */}
          <section className="detail-section">
            <h3 className="detail-section__title">Información de la obra</h3>
            <dl className="detail-facts">
              <div>
                <dt>Año</dt>
                <dd>{book.published_year || '—'}</dd>
              </div>
              <div>
                <dt>Editorial</dt>
                <dd>{book.publisher || '—'}</dd>
              </div>
              <div>
                <dt>Idioma</dt>
                <dd>{book.language || '—'}</dd>
              </div>
              <div>
                <dt>ISBN</dt>
                <dd className="mono">{book.isbn || '—'}</dd>
              </div>
              {isLocal && (
                <div>
                  <dt>Ubicación</dt>
                  <dd>{book.shelf_location || 'Sin asignar'}</dd>
                </div>
              )}
              {isLocal && (
                <div>
                  <dt>Categoría</dt>
                  <dd>{book.category_name || 'Sin categoría'}</dd>
                </div>
              )}
            </dl>
          </section>

          {/* Synopsis */}
          <section className="detail-section">
            <h3 className="detail-section__title">Sinopsis</h3>
            <p className="detail-prose">
              {resolvedDescription ||
                (loadingDetails
                  ? 'Consultando reseña bibliográfica...'
                  : 'No hay una sinopsis registrada para esta obra.')}
            </p>

            {excerpts.length > 0 && (
              <div className="reader-excerpts" style={{ marginTop: '12px' }}>
                {excerpts.slice(0, 2).map((ex, i) => (
                  <blockquote key={i}>“{ex}”</blockquote>
                ))}
              </div>
            )}

            {subjects.length > 0 && (
              <p className="detail-subjects">
                <span>Materias: </span>
                {subjects.slice(0, 6).join(' · ')}
              </p>
            )}
          </section>

          {/* Author Section */}
          <section className="detail-section detail-author-card">
            <h3 className="detail-section__title">Sobre el autor</h3>

            <div className="author-profile">
              {authorPhoto ? (
                <img
                  src={authorPhoto}
                  alt={`Retrato de ${authorInfo.name}`}
                  className="author-avatar author-avatar--photo"
                  loading="lazy"
                  onError={() => setFailedAuthorPhoto(authorInfo.photo_url)}
                />
              ) : (
                <div className="author-avatar" aria-hidden="true">
                  {getInitials(authorInfo?.name || book.author)}
                </div>
              )}

              <div className="author-profile__meta">
                <h4>{authorInfo?.name || book.author}</h4>
                {lifeSpan && <span className="author-dates">{lifeSpan}</span>}
                {authorInfo?.top_work && (
                  <span className="author-notable">
                    Obra destacada: <em>{authorInfo.top_work}</em>
                    {authorInfo.work_count ? ` · ${authorInfo.work_count} obras registradas` : ''}
                  </span>
                )}
              </div>
            </div>

            <p className="detail-prose">
              {loadingDetails && !authorInfo
                ? 'Buscando semblanza biográfica del autor...'
                : authorInfo?.bio ||
                  `Autor de «${book.title}». No se encontró una biografía extensa pública para este autor.`}
            </p>

            {(authorInfo?.profile_url || enriched?.external_page_url) && (
              <div className="detail-links">
                {authorInfo?.profile_url && (
                  <a
                    href={authorInfo.profile_url}
                    target="_blank"
                    rel="noreferrer"
                    className="count-link"
                  >
                    Ficha del autor en Open Library <ExternalLinkIcon size={12} />
                  </a>
                )}
              </div>
            )}
          </section>
        </div>

        {isLocal && (
          <footer className="detail-drawer__footer">
            <button
              type="button"
              className="btn btn--secondary btn--sm"
              onClick={() => onEdit(book)}
            >
              <EditIcon size={14} />
              Editar ficha
            </button>
            <button
              type="button"
              className="btn btn--danger-ghost btn--sm"
              onClick={() => onDelete(book)}
            >
              <TrashIcon size={14} />
              Eliminar obra
            </button>
          </footer>
        )}
      </aside>
    </div>
  );
}
