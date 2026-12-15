import { useEffect, useRef, useState } from 'react';
import { booksApi, exploreApi } from '../services/api';
import { BookCover } from './BookCover';
import {
  BookmarkIcon,
  BookOpenIcon,
  CheckCircleIcon,
  CloseIcon,
  ExternalLinkIcon,
  FileTextIcon,
  PlusIcon,
  TrashIcon,
  UploadIcon,
} from './Icons';

export function BookReaderModal({
  target,
  onImportExternal,
  onContentSaved,
  onReadingChanged,
  onClose,
}) {
  // target: { kind: 'local', book } | { kind: 'external', book }
  const book = target.book;
  const isLocal = target.kind === 'local';

  const initialPage = isLocal && book.current_page > 1 ? book.current_page : 1;
  const [page, setPage] = useState(initialPage);
  const [pageInput, setPageInput] = useState(String(initialPage));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [fontSize, setFontSize] = useState(17);
  const [readingSerif, setReadingSerif] = useState(true);
  const [showEmbed, setShowEmbed] = useState(false);

  // Reading status & notes drawer inside reader
  const [readingStatus, setReadingStatus] = useState(book.reading_status || 'unread');
  const [notesOpen, setNotesOpen] = useState(false);
  const [notes, setNotes] = useState([]);
  const [noteQuote, setNoteQuote] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  // Local text editor mode (for local books)
  const [editMode, setEditMode] = useState(false);
  const [draftText, setDraftText] = useState('');
  const [savingText, setSavingText] = useState(false);
  const [importing, setImporting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const sheetRef = useRef(null);
  const onReadingChangedRef = useRef(onReadingChanged);
  useEffect(() => {
    onReadingChangedRef.current = onReadingChanged;
  }, [onReadingChanged]);

  // Load book content for current page + auto-save reading progress for local books
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        let res;
        if (isLocal) {
          res = await booksApi.getContent(book.id, page);
        } else {
          res = await exploreApi.getContent({
            source: book.external_source,
            id: book.external_id,
            text_url: book.text_url,
            reader_url: book.reader_url,
            title: book.title,
            author: book.author,
            page,
          });
        }
        if (cancelled) return;
        setData(res.data);
        setPageInput(String(res.data.page || page));
        setError('');
        if (sheetRef.current) {
          sheetRef.current.scrollTop = 0;
        }

        // Persist automatic page bookmark for local paginated books
        if (
          isLocal &&
          (res.data.mode === 'full_text' || res.data.mode === 'local_text') &&
          res.data.total_pages
        ) {
          booksApi
            .updateReading(book.id, {
              current_page: res.data.page,
              total_pages: res.data.total_pages,
            })
            .then((updated) => {
              if (!cancelled && updated?.data) {
                setReadingStatus(updated.data.reading_status);
                onReadingChangedRef.current?.();
              }
            })
            .catch(() => {
              // Silent background save error
            });
        }
      } catch (err) {
        if (!cancelled) setError(err.message || 'No se pudo cargar el contenido de la obra.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLocal, book.id, book.external_source, book.external_id, book.text_url, book.reader_url, book.title, book.author, page, reloadKey]);

  // Load saved notes for local books
  useEffect(() => {
    if (!isLocal) return undefined;
    let cancelled = false;
    (async () => {
      try {
        const res = await booksApi.listNotes(book.id);
        if (!cancelled) setNotes(res.data || []);
      } catch {
        // Ignore notes load error
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isLocal, book.id]);

  function goToPage(nextPage) {
    const maxPage = data?.total_pages || 1;
    const bounded = Math.min(Math.max(1, nextPage), maxPage);
    if (bounded === page) return;
    setLoading(true);
    setPage(bounded);
  }

  function handlePageJump(e) {
    e.preventDefault();
    const parsed = Number(pageInput);
    if (Number.isInteger(parsed)) {
      goToPage(parsed);
    }
  }

  function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setDraftText(reader.result);
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  async function handleSaveLocalText(e) {
    e.preventDefault();
    setSavingText(true);
    try {
      await booksApi.saveContent(book.id, { content_text: draftText });
      setEditMode(false);
      setPage(1);
      setLoading(true);
      setReloadKey((k) => k + 1);
      onContentSaved?.();
    } catch (err) {
      setError(err.message || 'No se pudo guardar el texto.');
    } finally {
      setSavingText(false);
    }
  }

  async function handleToggleCompleted() {
    if (!isLocal) return;
    const nextStatus = readingStatus === 'completed' ? 'reading' : 'completed';
    try {
      await booksApi.updateReading(book.id, { reading_status: nextStatus });
      setReadingStatus(nextStatus);
      onReadingChanged?.();
    } catch {
      // Ignore
    }
  }

  async function handleAddNote(e) {
    e.preventDefault();
    if (!noteBody.trim() && !noteQuote.trim()) return;
    setSavingNote(true);
    try {
      const res = await booksApi.createNote(book.id, {
        quote: noteQuote.trim(),
        note: noteBody.trim(),
        page_number: isTextMode ? data?.page || page : null,
      });
      setNotes((prev) => [res.data, ...prev]);
      setNoteQuote('');
      setNoteBody('');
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
      await onImportExternal(book);
    } finally {
      setImporting(false);
    }
  }

  const isTextMode = data?.mode === 'full_text' || data?.mode === 'local_text';
  const paragraphs = isTextMode
    ? String(data?.content || '')
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
    : [];

  const sourceLabel =
    data?.mode === 'local_text'
      ? 'Texto guardado en biblioteca'
      : data?.source === 'gutendex'
        ? 'Texto completo · Project Gutenberg'
        : data?.source === 'openlibrary'
          ? 'Vista previa · Open Library / Internet Archive'
          : 'Ficha de lectura';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="reader-title">
      <div className={`reader-modal ${notesOpen ? 'reader-modal--with-notes' : ''}`}>
        <header className="reader-header">
          <div className="reader-header__meta">
            <BookCover title={book.title} author={book.author} coverUrl={book.cover_url || data?.cover_url} size="sm" />
            <div className="reader-header__titles">
              <span className="category-eyebrow">{sourceLabel}</span>
              <h2 id="reader-title">{data?.title || book.title}</h2>
              <p>{data?.author || book.author}</p>
            </div>
          </div>

          <div className="reader-header__controls">
            {isTextMode && !editMode && (
              <div className="reader-typo-controls" role="group" aria-label="Ajustes de lectura">
                <button
                  type="button"
                  className="btn btn--subtle btn--sm"
                  onClick={() => setFontSize((s) => Math.max(13, s - 1))}
                  title="Reducir tamaño de letra"
                >
                  A−
                </button>
                <button
                  type="button"
                  className="btn btn--subtle btn--sm"
                  onClick={() => setFontSize((s) => Math.min(24, s + 1))}
                  title="Aumentar tamaño de letra"
                >
                  A+
                </button>
                <button
                  type="button"
                  className="btn btn--subtle btn--sm"
                  onClick={() => setReadingSerif((v) => !v)}
                  title="Cambiar tipografía de lectura"
                >
                  {readingSerif ? 'Serif' : 'Sans'}
                </button>
              </div>
            )}

            {isLocal && (
              <>
                <button
                  type="button"
                  className={`btn btn--sm ${notesOpen ? 'btn--primary' : 'btn--secondary'}`}
                  onClick={() => setNotesOpen((v) => !v)}
                >
                  <BookmarkIcon size={14} />
                  Notas ({notes.length})
                </button>

                <button
                  type="button"
                  className={`btn btn--sm ${readingStatus === 'completed' ? 'btn--primary' : 'btn--subtle'}`}
                  onClick={handleToggleCompleted}
                  title="Marcar libro como leído"
                >
                  <CheckCircleIcon size={14} />
                  {readingStatus === 'completed' ? 'Leído' : 'Marcar leído'}
                </button>

                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => setEditMode((v) => !v)}
                >
                  <FileTextIcon size={14} />
                  {editMode ? 'Volver' : '.txt'}
                </button>
              </>
            )}

            {!isLocal && onImportExternal && (
              <button
                type="button"
                className="btn btn--primary btn--sm"
                onClick={handleImport}
                disabled={importing}
              >
                <PlusIcon size={14} />
                {importing ? 'Guardando...' : 'Guardar en catálogo'}
              </button>
            )}

            <button
              type="button"
              className="btn btn--ghost btn--icon"
              onClick={onClose}
              aria-label="Cerrar lector"
            >
              <CloseIcon size={18} />
            </button>
          </div>
        </header>

        <div className="reader-workspace">
          <div className="reader-body" ref={sheetRef}>
            {editMode && isLocal ? (
              <form onSubmit={handleSaveLocalText} className="reader-editor">
                <div className="reader-editor__top">
                  <div>
                    <h3>Texto integrado para «{book.title}»</h3>
                    <p>
                      Pega el contenido o carga un archivo <code>.txt</code> desde tu equipo para leer esta obra
                      directamente en la aplicación sin depender de conexión externa.
                    </p>
                  </div>
                  <label className="btn btn--secondary btn--sm">
                    <UploadIcon size={14} />
                    Subir archivo .txt
                    <input
                      type="file"
                      accept=".txt,text/plain"
                      onChange={handleFileUpload}
                      style={{ display: 'none' }}
                    />
                  </label>
                </div>

                <textarea
                  className="reader-textarea"
                  value={draftText}
                  onChange={(e) => setDraftText(e.target.value)}
                  placeholder="Pega aquí capítulos, extractos o el texto completo del libro..."
                />

                <div className="modal__footer">
                  <button
                    type="button"
                    className="btn btn--secondary"
                    onClick={() => setEditMode(false)}
                    disabled={savingText}
                  >
                    Cancelar
                  </button>
                  <button type="submit" className="btn btn--primary" disabled={savingText}>
                    {savingText ? 'Guardando...' : 'Guardar texto en biblioteca'}
                  </button>
                </div>
              </form>
            ) : loading ? (
              <div className="reader-loading">
                <BookOpenIcon size={24} />
                <p>Preparando la edición de lectura...</p>
              </div>
            ) : error ? (
              <div className="reader-loading">
                <p className="form-error">{error}</p>
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => {
                    setLoading(true);
                    setReloadKey((k) => k + 1);
                  }}
                >
                  Reintentar
                </button>
              </div>
            ) : isTextMode ? (
              <article
                className={`reader-sheet ${readingSerif ? 'reader-sheet--serif' : 'reader-sheet--sans'}`}
                style={{ fontSize: `${fontSize}px` }}
              >
                {paragraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </article>
            ) : (
              <div className="reader-preview">
                <section className="reader-preview__section">
                  <h3>Sinopsis y contenido disponible</h3>
                  <p className="reader-preview__text">
                    {data?.description ||
                      'Esta obra cuenta con derechos de autor vigentes, por lo que no se distribuye como texto plano libre; puedes consultar su ficha ampliada, extractos o abrir la vista previa oficial.'}
                  </p>
                </section>

                {Array.isArray(data?.excerpts) && data.excerpts.length > 0 && (
                  <section className="reader-preview__section">
                    <h4>Pasajes y extractos</h4>
                    <div className="reader-excerpts">
                      {data.excerpts.map((ex, i) => (
                        <blockquote key={i}>“{ex}”</blockquote>
                      ))}
                    </div>
                  </section>
                )}

                {Array.isArray(data?.subjects) && data.subjects.length > 0 && (
                  <section className="reader-preview__section">
                    <h4>Materias y temas</h4>
                    <p className="reader-subjects">{data.subjects.join(' · ')}</p>
                  </section>
                )}

                <div className="reader-preview__actions">
                  {data?.embed_url && (
                    <button
                      type="button"
                      className="btn btn--primary"
                      onClick={() => setShowEmbed((v) => !v)}
                    >
                      <BookOpenIcon size={15} />
                      {showEmbed ? 'Ocultar visor integrado' : 'Abrir visor de Internet Archive'}
                    </button>
                  )}

                  {data?.external_page_url && (
                    <a
                      href={data.external_page_url}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn--secondary"
                      style={{ textDecoration: 'none' }}
                    >
                      <ExternalLinkIcon size={14} />
                      Ver edición en biblioteca digital
                    </a>
                  )}

                  {isLocal && (
                    <button
                      type="button"
                      className="btn btn--subtle"
                      onClick={() => setEditMode(true)}
                    >
                      <UploadIcon size={14} />
                      Cargar mi propio .txt
                    </button>
                  )}
                </div>

                {showEmbed && data?.embed_url && (
                  <div className="reader-iframe-wrap">
                    <iframe
                      src={data.embed_url}
                      title={`Visor de ${book.title}`}
                      className="reader-iframe"
                      allowFullScreen
                    />
                  </div>
                )}
              </div>
            )}
          </div>

          {isLocal && notesOpen && (
            <aside className="reader-notes-pane" aria-label="Notas y citas del libro">
              <div className="reader-notes-pane__header">
                <h3>Notas y citas</h3>
                {isTextMode && <span className="field__hint">Vinculadas a pág. {data?.page || page}</span>}
              </div>

              <form onSubmit={handleAddNote} className="note-form">
                <textarea
                  rows={2}
                  value={noteQuote}
                  onChange={(e) => setNoteQuote(e.target.value)}
                  placeholder="Cita o pasaje literal (opcional)..."
                />
                <textarea
                  rows={3}
                  value={noteBody}
                  onChange={(e) => setNoteBody(e.target.value)}
                  placeholder="Tu reflexión o apunte sobre esta página..."
                />
                <button
                  type="submit"
                  className="btn btn--primary btn--sm btn--full"
                  disabled={savingNote || (!noteBody.trim() && !noteQuote.trim())}
                >
                  <PlusIcon size={13} />
                  {savingNote
                    ? 'Guardando...'
                    : isTextMode
                      ? `Guardar en pág. ${data?.page || page}`
                      : 'Guardar nota'}
                </button>
              </form>

              <div className="notes-list">
                {notes.length === 0 ? (
                  <p className="field__hint">
                    Aún no tienes notas en esta obra. Guarda citas o reflexiones mientras lees.
                  </p>
                ) : (
                  notes.map((n) => (
                    <article key={n.id} className="note-item">
                      <div className="note-item__top">
                        {n.page_number ? (
                          <button
                            type="button"
                            className="count-link"
                            onClick={() => {
                              if (isTextMode) goToPage(n.page_number);
                            }}
                            title={isTextMode ? `Ir a la página ${n.page_number}` : undefined}
                          >
                            Pág. {n.page_number}
                          </button>
                        ) : (
                          <span className="field__hint">Nota general</span>
                        )}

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
                  ))
                )}
              </div>
            </aside>
          )}
        </div>

        {isTextMode && !editMode && data && (
          <footer className="reader-footer">
            <div className="reader-progress">
              <div className="stock-bar">
                <div
                  className="stock-bar__fill stock-bar__fill--ok"
                  style={{ width: `${Math.round((data.page / data.total_pages) * 100)}%` }}
                />
              </div>
              <span className="tabular">
                Página <strong>{data.page}</strong> de <strong>{data.total_pages}</strong>
                {' · '}
                {Math.round((data.page / data.total_pages) * 100)}%
                {isLocal && ' · Progreso guardado'}
              </span>
            </div>

            <div className="reader-nav">
              <button
                type="button"
                className="btn btn--secondary btn--sm"
                disabled={data.page <= 1 || loading}
                onClick={() => goToPage(data.page - 1)}
              >
                ← Anterior
              </button>

              <form onSubmit={handlePageJump} className="reader-jump">
                <input
                  type="number"
                  min={1}
                  max={data.total_pages}
                  value={pageInput}
                  onChange={(e) => setPageInput(e.target.value)}
                  aria-label="Ir a página"
                />
                <button type="submit" className="btn btn--subtle btn--sm">
                  Ir
                </button>
              </form>

              <button
                type="button"
                className="btn btn--secondary btn--sm"
                disabled={data.page >= data.total_pages || loading}
                onClick={() => goToPage(data.page + 1)}
              >
                Siguiente →
              </button>

              {data.external_page_url && (
                <a
                  href={data.external_page_url}
                  target="_blank"
                  rel="noreferrer"
                  className="btn btn--ghost btn--sm"
                  style={{ textDecoration: 'none' }}
                  title="Abrir fuente original"
                >
                  <ExternalLinkIcon size={13} />
                  Fuente
                </a>
              )}
            </div>
          </footer>
        )}
      </div>
    </div>
  );
}
