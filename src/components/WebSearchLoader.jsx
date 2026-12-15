import { BookOpenIcon } from './Icons';

export function WebSearchLoader({ query, source = 'all' }) {
  const sourceLabel =
    source === 'gutendex'
      ? 'Project Gutenberg'
      : source === 'openlibrary'
        ? 'Open Library'
        : 'bibliotecas digitales';

  return (
    <div className="web-loader-wrap" role="status" aria-live="polite">
      <div className="web-loader-card">
        <div className="web-loader-emblem" aria-hidden="true">
          <span className="web-loader-orbit" />
          <BookOpenIcon size={18} />
        </div>

        <div className="web-loader-copy">
          <h3>Buscando «{query}»</h3>
          <p>Consultando {sourceLabel}</p>
        </div>

        <div className="web-loader-line" aria-hidden="true">
          <div className="web-loader-line__glow" />
        </div>
      </div>

      <div className="books-grid" aria-hidden="true">
        {[0, 1, 2].map((idx) => (
          <div key={idx} className="skeleton-card">
            <div className="skeleton-card__stage">
              <div className="skeleton-card__cover skeleton-shimmer" />
            </div>
            <div className="skeleton-card__body">
              <div className="skeleton-line skeleton-line--title skeleton-shimmer" />
              <div className="skeleton-line skeleton-line--sub skeleton-shimmer" />
              <div className="skeleton-line skeleton-line--desc skeleton-shimmer" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
