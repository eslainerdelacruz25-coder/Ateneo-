import { useCallback, useEffect, useMemo, useState } from 'react';
import './App.css';
import { BookCard } from './components/BookCard';
import { BookDetailPanel } from './components/BookDetailPanel';
import { BookModal } from './components/BookModal';
import { BookReaderModal } from './components/BookReaderModal';
import { BooksTable } from './components/BooksTable';
import { CategoriesView } from './components/CategoriesView';
import { CategoryModal } from './components/CategoryModal';
import { ConfirmModal } from './components/ConfirmModal';
import { ExploreView } from './components/ExploreView';
import { ExternalBookCard } from './components/ExternalBookCard';
import {
  BookOpenIcon,
  BrandLogoIcon,
  CheckCircleIcon,
  ChevronDownIcon,
  CompassIcon,
  DownloadIcon,
  GridIcon,
  MoonIcon,
  PaletteIcon,
  PanelLeftIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  StarIcon,
  SunIcon,
  TableIcon,
  TagIcon,
} from './components/Icons';
import { SettingsModal } from './components/SettingsModal';
import { StatsBar } from './components/StatsBar';
import { StockModal } from './components/StockModal';
import { booksApi, categoriesApi, exploreApi, healthApi, settingsApi } from './services/api';
import { exportBooksToCsv } from './utils/exportCsv';

const DEFAULT_SETTINGS = {
  library_name: 'Ateneo',
  library_subtitle: 'Catálogo, lectura y acervo',
  logo_icon: 'book',
  theme_mode: 'dark',
  accent_palette: 'walnut',
  font_style: 'editorial',
};

const SORT_OPTIONS = [
  { value: 'id:desc', label: 'Más recientes' },
  { value: 'last_read_at:desc', label: 'Leídos recientemente' },
  { value: 'rating:desc', label: 'Mejor calificados' },
  { value: 'title:asc', label: 'Título (A–Z)' },
  { value: 'author:asc', label: 'Autor (A–Z)' },
  { value: 'published_year:desc', label: 'Año (reciente)' },
  { value: 'shelf_location:asc', label: 'Ubicación (estante)' },
  { value: 'stock_available:desc', label: 'Mayor disponibilidad' },
  { value: 'stock_available:asc', label: 'Menor disponibilidad' },
];

const LANGUAGE_FILTERS = ['Español', 'Inglés', 'Francés', 'Portugués', 'Italiano', 'Alemán', 'Japonés'];

function useDebouncedValue(value, delayMs = 250) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(id);
  }, [value, delayMs]);
  return debounced;
}

export default function App() {
  const [activeTab, setActiveTab] = useState('books');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [libraryMenuOpen, setLibraryMenuOpen] = useState(true);
  const [collectionsOpen, setCollectionsOpen] = useState(true);
  const [viewMode, setViewMode] = useState(() => {
    try {
      return localStorage.getItem('biblioteca_view_mode') || 'cards';
    } catch {
      return 'cards';
    }
  });

  // Settings & theme
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Health & stats
  const [apiStatus, setApiStatus] = useState('loading');
  const [stats, setStats] = useState(null);
  const [globalError, setGlobalError] = useState('');

  // Categories
  const [categories, setCategories] = useState([]);
  const [allCategories, setAllCategories] = useState([]);
  const [catSearch, setCatSearch] = useState('');
  const debouncedCatSearch = useDebouncedValue(catSearch);
  const [loadingCategories, setLoadingCategories] = useState(true);

  // Books & filters
  const [books, setBooks] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 12, totalPages: 1 });
  const [loadedBooksKey, setLoadedBooksKey] = useState('');
  const [bookSearch, setBookSearch] = useState('');
  const debouncedBookSearch = useDebouncedValue(bookSearch);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('');
  const [languageFilter, setLanguageFilter] = useState('');
  const [readingStatusFilter, setReadingStatusFilter] = useState('');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [sortOption, setSortOption] = useState('id:desc');
  const [page, setPage] = useState(1);
  const [busyStockId, setBusyStockId] = useState(null);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);
  const [webFallback, setWebFallback] = useState({
    forQuery: '',
    results: [],
    counts: null,
    error: '',
  });

  // Modals & Reader
  const [bookModal, setBookModal] = useState(null);
  const [stockModalBook, setStockModalBook] = useState(null);
  const [categoryModal, setCategoryModal] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [detailTarget, setDetailTarget] = useState(null);
  const [readerTarget, setReaderTarget] = useState(null);
  const [exploreSeedQuery, setExploreSeedQuery] = useState('');
  const [exploreRunId, setExploreRunId] = useState(0);

  const liveDetailTarget = useMemo(() => {
    if (!detailTarget) return null;
    if (detailTarget.kind === 'local') {
      const fresh = books.find((b) => b.id === detailTarget.book.id);
      return { kind: 'local', book: fresh || detailTarget.book };
    }
    return detailTarget;
  }, [detailTarget, books]);

  const importedKeys = useMemo(() => {
    const keys = new Set();
    for (const b of books) {
      if (b.external_source && b.external_id) {
        keys.add(`${b.external_source}:${b.external_id}`);
      }
    }
    return keys;
  }, [books]);

  const spotlightBook = useMemo(() => {
    if (books.length === 0) return null;
    const inProgress = books
      .filter((b) => b.reading_status === 'reading')
      .sort((a, b) => String(b.last_read_at || '').localeCompare(String(a.last_read_at || '')));
    if (inProgress.length > 0) return inProgress[0];
    return books.find((b) => b.is_featured) || books.find((b) => b.cover_url) || books[0];
  }, [books]);

  // Toast
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const id = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(id);
  }, [toast]);

  // Apply theme, accent palette, font style, and document title
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = settings.theme_mode || 'dark';
    root.dataset.accent = settings.accent_palette || 'walnut';
    root.dataset.font = settings.font_style || 'editorial';
    document.title = `${settings.library_name || 'Ateneo'} — Gestión de Biblioteca`;
  }, [settings]);

  const triggerReload = useCallback(() => {
    setReloadTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [healthRes, allCatRes, settingsRes] = await Promise.all([
          healthApi.get(),
          categoriesApi.list(''),
          settingsApi.get(),
        ]);
        if (cancelled) return;
        setStats(healthRes.stats);
        setAllCategories(allCatRes.data);
        setSettings((prev) => ({ ...prev, ...settingsRes.data }));
        setApiStatus('online');
        setGlobalError('');
      } catch (err) {
        if (cancelled) return;
        setApiStatus('offline');
        setGlobalError(err.message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [reloadTick]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await categoriesApi.list(debouncedCatSearch);
        if (cancelled) return;
        setCategories(res.data);
      } catch (err) {
        if (!cancelled) setGlobalError(err.message);
      } finally {
        if (!cancelled) setLoadingCategories(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [debouncedCatSearch, reloadTick]);

  const currentBooksKey = `${debouncedBookSearch}|${categoryFilter}|${availabilityFilter}|${languageFilter}|${readingStatusFilter}|${featuredOnly}|${sortOption}|${page}|${reloadTick}`;
  const loadingBooks = loadedBooksKey !== currentBooksKey;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [sort, order] = sortOption.split(':');
        const res = await booksApi.list({
          search: debouncedBookSearch,
          category_id: categoryFilter,
          available: availabilityFilter,
          language: languageFilter,
          reading_status: readingStatusFilter,
          featured: featuredOnly ? 'true' : '',
          sort,
          order,
          page,
          limit: 12,
        });
        if (cancelled) return;
        setBooks(res.data);
        setPagination(res.pagination);
        setLoadedBooksKey(currentBooksKey);
      } catch (err) {
        if (!cancelled) {
          setGlobalError(err.message);
          setLoadedBooksKey(currentBooksKey);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [debouncedBookSearch, categoryFilter, availabilityFilter, languageFilter, readingStatusFilter, featuredOnly, sortOption, page, reloadTick, currentBooksKey]);

  // Automatic web search fallback when local catalog returns 0 matches for a search term
  const trimmedBookQuery = debouncedBookSearch.trim();
  const shouldAutoSearchWeb =
    activeTab === 'books' &&
    !loadingBooks &&
    books.length === 0 &&
    trimmedBookQuery.length >= 2;
  const isWebFallbackLoading = shouldAutoSearchWeb && webFallback.forQuery !== trimmedBookQuery;

  useEffect(() => {
    if (!shouldAutoSearchWeb || webFallback.forQuery === trimmedBookQuery) {
      return undefined;
    }

    let cancelled = false;
    (async () => {
      try {
        const res = await exploreApi.search({
          q: trimmedBookQuery,
          source: 'all',
        });
        if (cancelled) return;
        setWebFallback({
          forQuery: trimmedBookQuery,
          results: res.data || [],
          counts: res.counts || null,
          error: '',
        });
      } catch (err) {
        if (cancelled) return;
        setWebFallback({
          forQuery: trimmedBookQuery,
          results: [],
          counts: null,
          error: err.message || 'No se pudo consultar la web en este momento.',
        });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [shouldAutoSearchWeb, trimmedBookQuery, webFallback.forQuery]);

  function handleViewModeChange(mode) {
    setViewMode(mode);
    try {
      localStorage.setItem('biblioteca_view_mode', mode);
    } catch {
      // Ignore storage errors
    }
  }

  async function handleSaveSettings(payload) {
    const res = await settingsApi.update(payload);
    setSettings(res.data);
    setSettingsOpen(false);
    showToast('Personalización guardada.');
  }

  async function handleQuickToggleTheme() {
    const nextMode = settings.theme_mode === 'dark' ? 'light' : 'dark';
    setSettings((prev) => ({ ...prev, theme_mode: nextMode }));
    try {
      const res = await settingsApi.update({ theme_mode: nextMode });
      setSettings(res.data);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleExportCsv() {
    setExportingCsv(true);
    try {
      const [sort, order] = sortOption.split(':');
      const res = await booksApi.list({
        search: debouncedBookSearch,
        category_id: categoryFilter,
        available: availabilityFilter,
        language: languageFilter,
        reading_status: readingStatusFilter,
        featured: featuredOnly ? 'true' : '',
        sort,
        order,
        page: 1,
        limit: 100,
      });
      if (res.data.length === 0) {
        showToast('No hay libros para exportar con los filtros actuales.', 'error');
        return;
      }
      exportBooksToCsv(res.data, settings.library_name);
      showToast(`Exportados ${res.data.length} libro(s) a CSV.`);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setExportingCsv(false);
    }
  }

  async function handleSaveBook(payload) {
    if (bookModal?.mode === 'edit') {
      await booksApi.update(bookModal.book.id, payload);
      showToast('Libro actualizado correctamente.');
    } else {
      await booksApi.create(payload);
      showToast('Libro agregado al catálogo.');
    }
    setBookModal(null);
    triggerReload();
  }

  async function handleQuickStock(book, delta) {
    setBusyStockId(book.id);
    try {
      await booksApi.updateStock(book.id, { delta_available: delta });
      showToast(
        delta < 0
          ? `Préstamo registrado para "${book.title}".`
          : `Devolución registrada para "${book.title}".`
      );
      triggerReload();
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyStockId(null);
    }
  }

  async function handleToggleFeatured(book) {
    try {
      const res = await booksApi.toggleFeatured(book.id);
      showToast(
        res.data.is_featured
          ? `"${book.title}" añadido a destacados.`
          : `"${book.title}" quitado de destacados.`
      );
      triggerReload();
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleSaveStock(payload) {
    await booksApi.updateStock(stockModalBook.id, payload);
    showToast(`Stock de "${stockModalBook.title}" actualizado.`);
    setStockModalBook(null);
    triggerReload();
  }

  function requestDeleteBook(book) {
    setConfirmState({
      title: 'Eliminar libro',
      message: `¿Seguro que deseas eliminar "${book.title}" de ${book.author}? Esta acción no se puede deshacer.`,
      onConfirm: async () => {
        try {
          await booksApi.remove(book.id);
          setConfirmState(null);
          if (detailTarget?.kind === 'local' && detailTarget.book.id === book.id) {
            setDetailTarget(null);
          }
          showToast('Libro eliminado del catálogo.');
          triggerReload();
        } catch (err) {
          showToast(err.message, 'error');
          setConfirmState(null);
        }
      },
    });
  }

  async function handleSaveCategory(payload) {
    if (categoryModal?.mode === 'edit') {
      await categoriesApi.update(categoryModal.category.id, payload);
      showToast('Categoría actualizada.');
    } else {
      await categoriesApi.create(payload);
      showToast('Categoría creada correctamente.');
    }
    setCategoryModal(null);
    triggerReload();
  }

  function requestDeleteCategory(category) {
    setConfirmState({
      title: 'Eliminar categoría',
      message: `¿Eliminar la categoría "${category.name}"? Los libros asociados (${category.books_count}) se conservarán como "Sin categoría".`,
      onConfirm: async () => {
        try {
          await categoriesApi.remove(category.id);
          if (String(categoryFilter) === String(category.id)) {
            setCategoryFilter('');
            setPage(1);
          }
          setConfirmState(null);
          showToast('Categoría eliminada.');
          triggerReload();
        } catch (err) {
          showToast(err.message, 'error');
          setConfirmState(null);
        }
      },
    });
  }

  function handleJumpToCategory(categoryId) {
    setCategoryFilter(categoryId ? String(categoryId) : '');
    setPage(1);
    setActiveTab('books');
  }

  function clearBookFilters() {
    setBookSearch('');
    setCategoryFilter('');
    setAvailabilityFilter('');
    setLanguageFilter('');
    setReadingStatusFilter('');
    setFeaturedOnly(false);
    setSortOption('id:desc');
    setPage(1);
  }

  function handleSearchWorldwide(term) {
    setExploreSeedQuery(term);
    setExploreRunId((n) => n + 1);
    setActiveTab('explore');
  }

  async function handleImportExternalBook(item) {
    try {
      const created = await booksApi.create({
        title: item.title,
        author: item.author,
        isbn: item.isbn || null,
        published_year: item.published_year || null,
        publisher: item.publisher || '',
        description: item.description || '',
        cover_url: item.cover_url || '',
        language: item.language || 'Español',
        shelf_location: 'Biblioteca Digital',
        reader_url: item.text_url || item.reader_url || item.external_page_url || '',
        external_source: item.external_source || '',
        external_id: item.external_id || '',
        stock_total: 1,
        stock_available: 1,
      });
      showToast(`"${item.title}" guardado en tu catálogo.`);
      triggerReload();
      if (readerTarget?.kind === 'external' && readerTarget.book.external_id === item.external_id) {
        setReaderTarget({ kind: 'local', book: created.data });
      }
      if (detailTarget?.kind === 'external' && detailTarget.book.external_id === item.external_id) {
        setDetailTarget({ kind: 'local', book: created.data });
      }
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  const hasActiveFilters = Boolean(
    bookSearch || categoryFilter || availabilityFilter || languageFilter || readingStatusFilter || featuredOnly
  );

  const activeCategoryName = allCategories.find((c) => String(c.id) === String(categoryFilter))?.name;
  const readingFilterTitle =
    readingStatusFilter === 'reading'
      ? 'Leyendo ahora'
      : readingStatusFilter === 'completed'
        ? 'Obras leídas'
        : readingStatusFilter === 'unread'
          ? 'Por leer'
          : '';
  const pageTitle =
    activeTab === 'books'
      ? activeCategoryName
        ? `Colección · ${activeCategoryName}`
        : readingFilterTitle || 'Catálogo de libros'
      : activeTab === 'explore'
        ? 'Explorar y leer'
        : 'Colecciones y categorías';

  return (
    <div className={`workspace ${sidebarOpen ? '' : 'workspace--sidebar-collapsed'}`}>
      {/* Modern Left Sidebar */}
      <aside className="sidebar" aria-label="Navegación principal" aria-hidden={!sidebarOpen}>
        <div className="sidebar__brand">
          <div className="brand__logo">
            <BrandLogoIcon name={settings.logo_icon} size={21} />
          </div>
          <div className="sidebar__brand-text">
            <h1>{settings.library_name}</h1>
            <p>{settings.library_subtitle}</p>
          </div>
        </div>

        <nav className="sidebar__nav">
          <button
            type="button"
            className="sidebar__accordion-trigger"
            onClick={() => setLibraryMenuOpen((v) => !v)}
            aria-expanded={libraryMenuOpen}
          >
            <span className="sidebar__section-label">Biblioteca</span>
            <span className={`accordion-chevron ${libraryMenuOpen ? 'accordion-chevron--open' : ''}`}>
              <ChevronDownIcon size={14} />
            </span>
          </button>

          <div className={`accordion-panel ${libraryMenuOpen ? 'accordion-panel--open' : ''}`}>
            <div className="accordion-panel__inner">
              <button
                type="button"
                className={`nav-item ${activeTab === 'books' && !categoryFilter && !readingStatusFilter ? 'nav-item--active' : ''}`}
                onClick={() => {
                  setCategoryFilter('');
                  setReadingStatusFilter('');
                  setActiveTab('books');
                }}
              >
                <BookOpenIcon size={16} />
                <span>Catálogo</span>
                <span className="nav-badge">{stats?.total_books ?? books.length}</span>
              </button>

              <button
                type="button"
                className={`nav-item ${activeTab === 'books' && readingStatusFilter === 'reading' ? 'nav-item--active' : ''}`}
                onClick={() => {
                  setCategoryFilter('');
                  setReadingStatusFilter('reading');
                  setPage(1);
                  setActiveTab('books');
                }}
              >
                <StarIcon size={16} filled={readingStatusFilter === 'reading'} />
                <span>Leyendo ahora</span>
                <span className="nav-badge">{stats?.reading_books ?? 0}</span>
              </button>

              <button
                type="button"
                className={`nav-item ${activeTab === 'books' && readingStatusFilter === 'completed' ? 'nav-item--active' : ''}`}
                onClick={() => {
                  setCategoryFilter('');
                  setReadingStatusFilter('completed');
                  setPage(1);
                  setActiveTab('books');
                }}
              >
                <CheckCircleIcon size={16} />
                <span>Obras leídas</span>
                <span className="nav-badge">{stats?.completed_books ?? 0}</span>
              </button>

              <button
                type="button"
                className={`nav-item ${activeTab === 'explore' ? 'nav-item--active' : ''}`}
                onClick={() => setActiveTab('explore')}
              >
                <CompassIcon size={16} />
                <span>Explorar y leer</span>
                <span className="nav-badge nav-badge--accent">Global</span>
              </button>

              <button
                type="button"
                className={`nav-item ${activeTab === 'categories' ? 'nav-item--active' : ''}`}
                onClick={() => setActiveTab('categories')}
              >
                <TagIcon size={16} />
                <span>Categorías</span>
                <span className="nav-badge">{stats?.total_categories ?? allCategories.length}</span>
              </button>
            </div>
          </div>
        </nav>

        <div className="sidebar__collections">
          <div className="sidebar__section-head">
            <button
              type="button"
              className="sidebar__accordion-trigger"
              onClick={() => setCollectionsOpen((v) => !v)}
              aria-expanded={collectionsOpen}
            >
              <span className="sidebar__section-label">Colecciones</span>
              <span className={`accordion-chevron ${collectionsOpen ? 'accordion-chevron--open' : ''}`}>
                <ChevronDownIcon size={14} />
              </span>
            </button>
            <button
              type="button"
              className="sidebar__mini-add"
              onClick={() => setCategoryModal({ mode: 'create' })}
              title="Crear categoría"
              aria-label="Nueva categoría"
            >
              <PlusIcon size={13} />
            </button>
          </div>

          <div className={`accordion-panel ${collectionsOpen ? 'accordion-panel--open' : ''}`}>
            <div className="accordion-panel__inner sidebar__collection-list">
              {allCategories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`collection-link ${activeTab === 'books' && String(categoryFilter) === String(cat.id)
                      ? 'collection-link--active'
                      : ''
                    }`}
                  onClick={() => handleJumpToCategory(cat.id)}
                >
                  <span className="collection-link__dot" />
                  <span className="collection-link__name">{cat.name}</span>
                  <span className="collection-link__count">{cat.books_count}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="sidebar__footer">
          <div className="sidebar__status">
            <span
              className={`api-status ${apiStatus === 'online'
                  ? 'api-status--online'
                  : apiStatus === 'offline'
                    ? 'api-status--offline'
                    : ''
                }`}
            >
              <span className="api-status__dot" />
              {apiStatus === 'online'
                ? 'API activa'
                : apiStatus === 'offline'
                  ? 'Sin conexión'
                  : 'Conectando'}
            </span>

            <button
              type="button"
              className="btn btn--ghost btn--icon"
              onClick={handleQuickToggleTheme}
              title={settings.theme_mode === 'dark' ? 'Cambiar a Arena tostada' : 'Cambiar a Espresso oscuro'}
              aria-label="Cambiar ambiente de fondo"
            >
              {settings.theme_mode === 'dark' ? <SunIcon size={15} /> : <MoonIcon size={15} />}
            </button>
          </div>

          <button
            type="button"
            className="btn btn--secondary btn--full"
            onClick={() => setSettingsOpen(true)}
          >
            <PaletteIcon size={15} />
            Personalizar estudio
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="main-column">
        <header className="topbar">
          <div className="topbar__title">
            <button
              type="button"
              className="btn btn--ghost btn--icon"
              onClick={() => setSidebarOpen((v) => !v)}
              title={sidebarOpen ? 'Ocultar panel lateral' : 'Mostrar panel lateral'}
              aria-label={sidebarOpen ? 'Ocultar panel lateral' : 'Mostrar panel lateral'}
              aria-expanded={sidebarOpen}
            >
              <PanelLeftIcon size={17} />
            </button>
            <h2>{pageTitle}</h2>
          </div>

          <div className="topbar__actions">
            {activeTab === 'books' && (
              <>
                <div className="view-toggle" role="group" aria-label="Modo de visualización">
                  <button
                    type="button"
                    className={`view-toggle__btn ${viewMode === 'cards' ? 'view-toggle__btn--active' : ''}`}
                    onClick={() => handleViewModeChange('cards')}
                  >
                    <GridIcon size={14} />
                    Galería
                  </button>
                  <button
                    type="button"
                    className={`view-toggle__btn ${viewMode === 'table' ? 'view-toggle__btn--active' : ''}`}
                    onClick={() => handleViewModeChange('table')}
                  >
                    <TableIcon size={14} />
                    Tabla
                  </button>
                </div>

                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={handleExportCsv}
                  disabled={exportingCsv || books.length === 0}
                >
                  <DownloadIcon size={14} />
                  {exportingCsv ? 'Exportando...' : 'CSV'}
                </button>
              </>
            )}

            <button
              type="button"
              className="btn btn--primary btn--sm"
              onClick={() => setBookModal({ mode: 'create' })}
            >
              <PlusIcon size={15} />
              Nueva obra
            </button>
          </div>
        </header>

        <main className="main-content">
          {globalError && (
            <div className="error-banner" role="alert">
              <span>{globalError}</span>
              <button type="button" className="btn btn--secondary btn--sm" onClick={triggerReload}>
                <RefreshIcon size={14} />
                Reintentar
              </button>
            </div>
          )}

          {activeTab === 'books' ? (
            <section className="panel" aria-label="Catálogo de libros">
              {!hasActiveFilters && page === 1 && (
                <StatsBar
                  stats={stats}
                  loading={apiStatus === 'loading'}
                  spotlightBook={spotlightBook}
                  onReadSpotlight={(b) => setReaderTarget({ kind: 'local', book: b })}
                  onSelectSpotlight={(b) => setDetailTarget({ kind: 'local', book: b })}
                />
              )}

              <div className="toolbar toolbar--elevated">
                <div className="search-field">
                  <SearchIcon size={15} />
                  <input
                    type="search"
                    value={bookSearch}
                    onChange={(e) => {
                      setBookSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Buscar por título, autor, ISBN, editorial o estante..."
                    aria-label="Buscar libros"
                  />
                </div>

                <select
                  className="filter-select"
                  value={categoryFilter}
                  onChange={(e) => {
                    setCategoryFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filtrar por categoría"
                >
                  <option value="">Todas las categorías</option>
                  {allCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                  <option value="none">Sin categoría</option>
                </select>

                <select
                  className="filter-select"
                  value={languageFilter}
                  onChange={(e) => {
                    setLanguageFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filtrar por idioma"
                >
                  <option value="">Idioma</option>
                  {LANGUAGE_FILTERS.map((lang) => (
                    <option key={lang} value={lang}>
                      {lang}
                    </option>
                  ))}
                </select>

                <select
                  className="filter-select"
                  value={availabilityFilter}
                  onChange={(e) => {
                    setAvailabilityFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filtrar por disponibilidad"
                >
                  <option value="">Stock</option>
                  <option value="true">Disponibles</option>
                  <option value="false">Agotados</option>
                </select>

                <select
                  className="filter-select"
                  value={readingStatusFilter}
                  onChange={(e) => {
                    setReadingStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Filtrar por estado de lectura"
                >
                  <option value="">Mi lectura</option>
                  <option value="unread">Por leer</option>
                  <option value="reading">Leyendo</option>
                  <option value="completed">Leídos</option>
                </select>

                <button
                  type="button"
                  className={`featured-filter-btn ${featuredOnly ? 'featured-filter-btn--active' : ''}`}
                  onClick={() => {
                    setFeaturedOnly((v) => !v);
                    setPage(1);
                  }}
                  aria-pressed={featuredOnly}
                >
                  <StarIcon size={14} filled={featuredOnly} />
                  Destacados
                </button>

                <select
                  className="filter-select"
                  value={sortOption}
                  onChange={(e) => {
                    setSortOption(e.target.value);
                    setPage(1);
                  }}
                  aria-label="Ordenar libros"
                >
                  {SORT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>

                {hasActiveFilters && (
                  <button type="button" className="btn btn--ghost btn--sm" onClick={clearBookFilters}>
                    Limpiar
                  </button>
                )}
              </div>

              {bookSearch.trim().length >= 2 && books.length > 0 && (
                <div className="explore-bridge">
                  <span>
                    ¿Quieres ver más ediciones de <strong>«{bookSearch.trim()}»</strong> en la web?
                  </span>
                  <button
                    type="button"
                    className="count-link"
                    onClick={() => handleSearchWorldwide(bookSearch.trim())}
                  >
                    Buscar en biblioteca mundial →
                  </button>
                </div>
              )}

              {loadingBooks ? (
                <div className="empty-state">Cargando catálogo...</div>
              ) : books.length === 0 ? (
                shouldAutoSearchWeb ? (
                  <div className="web-fallback-section">
                    <div className="web-fallback-banner">
                      <div className="web-fallback-banner__copy">
                        <span className="eyebrow-tag">
                          <CompassIcon size={12} />
                          Búsqueda automática en la web
                        </span>
                        <p>
                          <strong>«{trimmedBookQuery}»</strong> no está en tu catálogo local.
                          {isWebFallbackLoading
                            ? ' Buscando automáticamente en Project Gutenberg y Open Library...'
                            : webFallback.results.length > 0
                              ? ` Encontramos ${webFallback.results.length} obra(s) en la web listas para leer o guardar.`
                              : ' No se encontraron resultados en la web para esta búsqueda.'}
                        </p>
                      </div>

                      <div className="web-fallback-banner__actions">
                        <button
                          type="button"
                          className="btn btn--secondary btn--sm"
                          onClick={() => handleSearchWorldwide(trimmedBookQuery)}
                        >
                          <CompassIcon size={13} />
                          Filtros web
                        </button>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={clearBookFilters}
                        >
                          Limpiar búsqueda
                        </button>
                      </div>
                    </div>

                    {isWebFallbackLoading ? (
                      <div className="empty-state">
                        <CompassIcon size={26} />
                        <h3>Buscando «{trimmedBookQuery}» en la web...</h3>
                        <p>Consultando ediciones digitales y portadas en Project Gutenberg y Open Library.</p>
                      </div>
                    ) : webFallback.error ? (
                      <div className="empty-state">
                        <p className="form-error">{webFallback.error}</p>
                        <button
                          type="button"
                          className="btn btn--secondary btn--sm"
                          onClick={() =>
                            setWebFallback({ forQuery: '', results: [], counts: null, error: '' })
                          }
                        >
                          Reintentar búsqueda web
                        </button>
                      </div>
                    ) : webFallback.results.length === 0 ? (
                      <div className="empty-state">
                        <BookOpenIcon size={28} />
                        <h3>Sin coincidencias en tu catálogo ni en la web</h3>
                        <p>Prueba con otro título, apellido del autor o crea el libro manualmente.</p>
                        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                          <button type="button" className="btn btn--secondary" onClick={clearBookFilters}>
                            Limpiar búsqueda
                          </button>
                          <button
                            type="button"
                            className="btn btn--primary"
                            onClick={() => setBookModal({ mode: 'create' })}
                          >
                            <PlusIcon size={15} />
                            Crear obra manualmente
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="books-grid">
                        {webFallback.results.map((item) => {
                          const key = `${item.external_source}:${item.external_id}`;
                          return (
                            <ExternalBookCard
                              key={key}
                              item={item}
                              isImported={importedKeys.has(key)}
                              onSelect={(it) => setDetailTarget({ kind: 'external', book: it })}
                              onRead={(it) => setReaderTarget({ kind: 'external', book: it })}
                              onImport={handleImportExternalBook}
                            />
                          );
                        })}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="empty-state">
                    <BookOpenIcon size={30} />
                    <h3>{hasActiveFilters ? 'No se encontraron libros con esos filtros' : 'Tu catálogo está vacío'}</h3>
                    <p>
                      {hasActiveFilters
                        ? 'Prueba limpiando los filtros o escribe el título en el buscador para encontrarlo en la web.'
                        : 'Agrega tu primer libro o explora la biblioteca mundial para importar obras.'}
                    </p>
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                      {hasActiveFilters ? (
                        <button type="button" className="btn btn--secondary" onClick={clearBookFilters}>
                          Limpiar filtros
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="btn btn--primary"
                          onClick={() => setBookModal({ mode: 'create' })}
                        >
                          <PlusIcon size={16} />
                          Agregar primer libro
                        </button>
                      )}
                    </div>
                  </div>
                )
              ) : (
                <>
                  {viewMode === 'table' ? (
                    <BooksTable
                      books={books}
                      busyStockId={busyStockId}
                      onSelect={(b) => setDetailTarget({ kind: 'local', book: b })}
                      onRead={(b) => setReaderTarget({ kind: 'local', book: b })}
                      onQuickStock={handleQuickStock}
                      onToggleFeatured={handleToggleFeatured}
                      onOpenStockModal={setStockModalBook}
                      onEdit={(b) => setBookModal({ mode: 'edit', book: b })}
                      onDelete={requestDeleteBook}
                    />
                  ) : (
                    <div className="books-grid">
                      {books.map((book) => (
                        <BookCard
                          key={book.id}
                          book={book}
                          busyStock={busyStockId === book.id}
                          onSelect={(b) => setDetailTarget({ kind: 'local', book: b })}
                          onRead={(b) => setReaderTarget({ kind: 'local', book: b })}
                          onQuickStock={handleQuickStock}
                          onToggleFeatured={handleToggleFeatured}
                          onOpenStockModal={setStockModalBook}
                          onEdit={(b) => setBookModal({ mode: 'edit', book: b })}
                          onDelete={requestDeleteBook}
                        />
                      ))}
                    </div>
                  )}

                  {pagination.totalPages > 1 && (
                    <nav className="pagination" aria-label="Paginación de libros">
                      <span>
                        Mostrando página <strong>{pagination.page}</strong> de{' '}
                        <strong>{pagination.totalPages}</strong> ({pagination.total} obras)
                      </span>
                      <div className="pagination__controls">
                        <button
                          type="button"
                          className="btn btn--secondary btn--sm"
                          disabled={page <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          Anterior
                        </button>
                        <button
                          type="button"
                          className="btn btn--secondary btn--sm"
                          disabled={page >= pagination.totalPages}
                          onClick={() => setPage((p) => p + 1)}
                        >
                          Siguiente
                        </button>
                      </div>
                    </nav>
                  )}
                </>
              )}
            </section>
          ) : activeTab === 'categories' ? (
            <CategoriesView
              categories={categories}
              loading={loadingCategories}
              search={catSearch}
              onSearchChange={setCatSearch}
              onCreate={() => setCategoryModal({ mode: 'create' })}
              onEdit={(category) => setCategoryModal({ mode: 'edit', category })}
              onDelete={requestDeleteCategory}
              onFilterByCategory={handleJumpToCategory}
            />
          ) : (
            <ExploreView
              key={exploreRunId}
              initialQuery={exploreSeedQuery}
              importedKeys={importedKeys}
              onSelectExternal={(item) => setDetailTarget({ kind: 'external', book: item })}
              onReadExternal={(item) => setReaderTarget({ kind: 'external', book: item })}
              onImportExternal={handleImportExternalBook}
            />
          )}
        </main>
      </div>

      {liveDetailTarget && (
        <BookDetailPanel
          key={
            liveDetailTarget.kind === 'local'
              ? `local-${liveDetailTarget.book.id}`
              : `ext-${liveDetailTarget.book.external_source}-${liveDetailTarget.book.external_id}`
          }
          target={liveDetailTarget}
          busyStock={liveDetailTarget.kind === 'local' && busyStockId === liveDetailTarget.book.id}
          isImportedExternal={
            liveDetailTarget.kind === 'external' &&
            importedKeys.has(`${liveDetailTarget.book.external_source}:${liveDetailTarget.book.external_id}`)
          }
          onClose={() => setDetailTarget(null)}
          onRead={(t) => setReaderTarget(t)}
          onQuickStock={handleQuickStock}
          onToggleFeatured={handleToggleFeatured}
          onOpenStockModal={setStockModalBook}
          onEdit={(b) => setBookModal({ mode: 'edit', book: b })}
          onDelete={requestDeleteBook}
          onImportExternal={handleImportExternalBook}
          onReadingChanged={triggerReload}
        />
      )}

      {readerTarget && (
        <BookReaderModal
          key={
            readerTarget.kind === 'local'
              ? `reader-local-${readerTarget.book.id}`
              : `reader-ext-${readerTarget.book.external_source}-${readerTarget.book.external_id}`
          }
          target={readerTarget}
          onImportExternal={handleImportExternalBook}
          onContentSaved={() => {
            showToast('Texto guardado en la ficha del libro.');
            triggerReload();
          }}
          onReadingChanged={triggerReload}
          onClose={() => setReaderTarget(null)}
        />
      )}

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          onSave={handleSaveSettings}
          onClose={() => setSettingsOpen(false)}
        />
      )}

      {bookModal && (
        <BookModal
          book={bookModal.mode === 'edit' ? bookModal.book : null}
          categories={allCategories}
          onSave={handleSaveBook}
          onClose={() => setBookModal(null)}
        />
      )}

      {stockModalBook && (
        <StockModal
          book={stockModalBook}
          onSave={handleSaveStock}
          onClose={() => setStockModalBook(null)}
        />
      )}

      {categoryModal && (
        <CategoryModal
          category={categoryModal.mode === 'edit' ? categoryModal.category : null}
          onSave={handleSaveCategory}
          onClose={() => setCategoryModal(null)}
        />
      )}

      {confirmState && (
        <ConfirmModal
          title={confirmState.title}
          message={confirmState.message}
          onConfirm={confirmState.onConfirm}
          onClose={() => setConfirmState(null)}
        />
      )}

      {toast && (
        <div className={`toast toast--${toast.type}`} role="status" aria-live="polite">
          {toast.message}
        </div>
      )}
    </div>
  );
}
