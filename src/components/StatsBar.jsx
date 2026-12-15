import { BookCover } from './BookCover';
import { BookOpenIcon, CheckCircleIcon, LayersIcon, SparklesIcon, TagIcon } from './Icons';

export function StatsBar({ stats, loading, spotlightBook, onReadSpotlight, onSelectSpotlight }) {
  const totalBooks = stats?.total_books ?? 0;
  const readingBooks = stats?.reading_books ?? 0;
  const completedBooks = stats?.completed_books ?? 0;
  const totalCategories = stats?.total_categories ?? 0;
  const totalCopies = stats?.total_copies ?? 0;
  const availableCopies = stats?.available_copies ?? 0;
  const loanedCopies = Math.max(0, totalCopies - availableCopies);
  const availabilityPct = totalCopies > 0 ? Math.round((availableCopies / totalCopies) * 100) : 0;

  const isContinuing =
    spotlightBook &&
    (spotlightBook.reading_status === 'reading' ||
      (spotlightBook.total_pages > 0 && spotlightBook.current_page > 1));

  const spotlightPct =
    spotlightBook && spotlightBook.total_pages > 0
      ? Math.min(100, Math.round((spotlightBook.current_page / spotlightBook.total_pages) * 100))
      : 0;

  return (
    <section className="bento-hero" aria-label="Destacado y métricas de la biblioteca">
      {spotlightBook && (
        <article
          className="spotlight-card"
          onClick={() => onSelectSpotlight?.(spotlightBook)}
        >
          {spotlightBook.cover_url && (
            <div
              className="spotlight-card__bg"
              style={{ backgroundImage: `url(${spotlightBook.cover_url})` }}
              aria-hidden="true"
            />
          )}
          <div className="spotlight-card__overlay" aria-hidden="true" />

          <div className="spotlight-card__inner">
            <div className="spotlight-card__cover">
              <BookCover
                title={spotlightBook.title}
                author={spotlightBook.author}
                coverUrl={spotlightBook.cover_url}
                size="spotlight"
              />
            </div>

            <div className="spotlight-card__body">
              <span className="eyebrow-tag">
                <SparklesIcon size={12} />
                {isContinuing
                  ? 'Continuar leyendo'
                  : spotlightBook.is_featured
                    ? 'Obra destacada'
                    : 'Lectura recomendada'}
              </span>
              <h2>{spotlightBook.title}</h2>
              <p className="spotlight-card__author">
                {spotlightBook.author}
                {spotlightBook.published_year ? ` · ${spotlightBook.published_year}` : ''}
              </p>

              {isContinuing && spotlightBook.total_pages > 0 ? (
                <div className="spotlight-progress">
                  <div className="stock-header">
                    <span className="stock-label">Tu progreso</span>
                    <span className="stock-numbers">
                      Página <strong>{spotlightBook.current_page}</strong> de {spotlightBook.total_pages} ({spotlightPct}%)
                    </span>
                  </div>
                  <div className="stock-bar">
                    <div
                      className="stock-bar__fill stock-bar__fill--ok"
                      style={{ width: `${spotlightPct}%` }}
                    />
                  </div>
                </div>
              ) : (
                spotlightBook.description && (
                  <p className="spotlight-card__desc">{spotlightBook.description}</p>
                )
              )}

              <div className="spotlight-card__actions" onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  onClick={() => onReadSpotlight?.(spotlightBook)}
                >
                  <BookOpenIcon size={14} />
                  {isContinuing && spotlightBook.current_page > 1
                    ? `Continuar en pág. ${spotlightBook.current_page}`
                    : 'Leer ahora'}
                </button>
                <button
                  type="button"
                  className="btn btn--glass btn--sm"
                  onClick={() => onSelectSpotlight?.(spotlightBook)}
                >
                  Ver ficha y notas
                </button>
              </div>
            </div>
          </div>
        </article>
      )}

      <div className="bento-stats">
        <article className="bento-stat">
          <div className="bento-stat__top">
            <span className="bento-stat__label">Obras</span>
            <span className="bento-stat__icon">
              <BookOpenIcon size={15} />
            </span>
          </div>
          <strong className="bento-stat__value">{loading ? '—' : totalBooks}</strong>
          <span className="bento-stat__note">
            {loading ? 'Cargando' : `${readingBooks} en lectura · ${completedBooks} leída${completedBooks === 1 ? '' : 's'}`}
          </span>
        </article>

        <article className="bento-stat">
          <div className="bento-stat__top">
            <span className="bento-stat__label">Colecciones</span>
            <span className="bento-stat__icon">
              <TagIcon size={15} />
            </span>
          </div>
          <strong className="bento-stat__value">{loading ? '—' : totalCategories}</strong>
          <span className="bento-stat__note">Categorías activas</span>
        </article>

        <article className="bento-stat">
          <div className="bento-stat__top">
            <span className="bento-stat__label">Acervo total</span>
            <span className="bento-stat__icon">
              <LayersIcon size={15} />
            </span>
          </div>
          <strong className="bento-stat__value">{loading ? '—' : totalCopies}</strong>
          <span className="bento-stat__note">
            {loading ? '—' : `${loanedCopies} en préstamo`}
          </span>
        </article>

        <article className="bento-stat bento-stat--accent">
          <div className="bento-stat__top">
            <span className="bento-stat__label">Disponibles</span>
            <span className="bento-stat__icon">
              <CheckCircleIcon size={15} />
            </span>
          </div>
          <strong className="bento-stat__value">
            {loading ? '—' : `${availabilityPct}%`}
          </strong>
          <div className="stock-bar">
            <div
              className="stock-bar__fill stock-bar__fill--ok"
              style={{ width: `${availabilityPct}%` }}
            />
          </div>
          <span className="bento-stat__note">
            {loading ? '—' : `${availableCopies} de ${totalCopies} en sala`}
          </span>
        </article>
      </div>
    </section>
  );
}
