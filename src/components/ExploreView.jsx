import { useEffect, useState } from 'react';
import { exploreApi } from '../services/api';
import { ExternalBookCard } from './ExternalBookCard';
import { BookOpenIcon, CompassIcon, SearchIcon } from './Icons';

const SUGGESTED_QUERIES = [
  'Don Quijote',
  'Sherlock Holmes',
  'Orgullo y prejuicio',
  'Julio Verne',
  'Frankenstein',
  'Gabriel García Márquez',
  'Franz Kafka',
  'El principito',
];

export function ExploreView({
  initialQuery = '',
  importedKeys,
  onSelectExternal,
  onReadExternal,
  onImportExternal,
}) {
  const [queryInput, setQueryInput] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [source, setSource] = useState('all');
  const [language, setLanguage] = useState('');
  const [results, setResults] = useState([]);
  const [counts, setCounts] = useState(null);
  const [warnings, setWarnings] = useState([]);
  const [loading, setLoading] = useState(Boolean(initialQuery));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!activeQuery || activeQuery.trim().length < 2) return undefined;

    let cancelled = false;
    (async () => {
      try {
        const res = await exploreApi.search({
          q: activeQuery.trim(),
          source,
          language,
        });
        if (cancelled) return;
        setResults(res.data || []);
        setCounts(res.counts || null);
        setWarnings(res.warnings || []);
        setError('');
      } catch (err) {
        if (!cancelled) setError(err.message || 'No se pudo completar la búsqueda.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [activeQuery, source, language]);

  function triggerSearch(term) {
    const clean = term.trim();
    if (clean.length < 2) {
      setError('Escribe al menos 2 caracteres para buscar.');
      return;
    }
    setQueryInput(clean);
    setError('');
    setLoading(true);
    setActiveQuery(clean);
  }

  function handleSubmit(e) {
    e.preventDefault();
    triggerSearch(queryInput);
  }

  return (
    <section className="panel" aria-label="Explorar biblioteca mundial">
      <div className="explore-hero">
        <div className="explore-hero__copy">
          <span className="eyebrow-tag">Biblioteca Mundial</span>
          <h2>Descubre y lee millones de obras</h2>
          <p>
            Consulta en tiempo real Project Gutenberg (texto completo integrado) y Open Library
            (catálogo universal, portadas, biografías y visor de archivo).
          </p>
        </div>

        <form className="toolbar toolbar--elevated" onSubmit={handleSubmit}>
          <div className="search-field">
            <SearchIcon size={15} />
            <input
              type="search"
              value={queryInput}
              onChange={(e) => setQueryInput(e.target.value)}
              placeholder="Busca cualquier libro por título, autor o tema (ej. Don Quijote, 1984, Borges)..."
              aria-label="Buscar en biblioteca mundial"
            />
          </div>

          <select
            className="filter-select"
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              if (activeQuery) setLoading(true);
            }}
            aria-label="Fuente de búsqueda"
          >
            <option value="all">Todas las fuentes</option>
            <option value="gutendex">Solo texto completo (Gutenberg)</option>
            <option value="openlibrary">Catálogo mundial (Open Library)</option>
          </select>

          {source !== 'openlibrary' && (
            <select
              className="filter-select"
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value);
                if (activeQuery) setLoading(true);
              }}
              aria-label="Idioma en Gutenberg"
            >
              <option value="">Todos los idiomas</option>
              <option value="es">Español</option>
              <option value="en">Inglés</option>
              <option value="fr">Francés</option>
              <option value="pt">Portugués</option>
            </select>
          )}

          <button type="submit" className="btn btn--primary" disabled={loading}>
            <SearchIcon size={14} />
            {loading ? 'Buscando...' : 'Buscar'}
          </button>
        </form>

        <div className="explore-suggestions">
          <span className="explore-suggestions__label">Sugerencias:</span>
          {SUGGESTED_QUERIES.map((term) => (
            <button
              key={term}
              type="button"
              className={`suggestion-chip ${activeQuery === term ? 'suggestion-chip--active' : ''}`}
              onClick={() => triggerSearch(term)}
            >
              {term}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="form-error">{error}</div>}

      {warnings.length > 0 && !loading && (
        <p className="field__hint">
          Nota: una fuente externa tardó más de lo habitual, pero se muestran los resultados disponibles.
        </p>
      )}

      {loading ? (
        <div className="empty-state">
          <CompassIcon size={24} />
          <h3>Consultando bibliotecas digitales...</h3>
          <p>Buscando ediciones en Project Gutenberg y Open Library para «{activeQuery}».</p>
        </div>
      ) : !activeQuery ? (
        <div className="empty-state">
          <CompassIcon size={26} />
          <h3>Empieza buscando un autor o título</h3>
          <p>
            Haz clic en cualquiera de las sugerencias superiores o escribe el nombre de cualquier obra
            para leerla o añadirla a tu colección.
          </p>
        </div>
      ) : results.length === 0 ? (
        <div className="empty-state">
          <BookOpenIcon size={26} />
          <h3>Sin resultados para «{activeQuery}»</h3>
          <p>Intenta con otro título, apellido de autor o cambia el filtro de fuente.</p>
        </div>
      ) : (
        <>
          {counts && (
            <div className="explore-summary">
              <span>
                Resultados para <strong>«{activeQuery}»</strong>: {counts.total} obras
                {counts.gutendex > 0 && ` · ${counts.gutendex} con texto completo`}
                {counts.openlibrary > 0 && ` · ${counts.openlibrary} en catálogo mundial`}
              </span>
            </div>
          )}

          <div className="books-grid">
            {results.map((item) => {
              const key = `${item.external_source}:${item.external_id}`;
              return (
                <ExternalBookCard
                  key={key}
                  item={item}
                  isImported={importedKeys.has(key)}
                  onSelect={onSelectExternal}
                  onRead={onReadExternal}
                  onImport={onImportExternal}
                />
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
