import { EditIcon, PlusIcon, SearchIcon, TagIcon, TrashIcon } from './Icons';

export function CategoriesView({
  categories,
  loading,
  search,
  onSearchChange,
  onCreate,
  onEdit,
  onDelete,
  onFilterByCategory,
}) {
  return (
    <section className="panel" aria-label="Gestión de categorías">
      <div className="toolbar">
        <div className="search-field">
          <SearchIcon size={15} />
          <input
            type="search"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filtrar colecciones por nombre o descripción..."
            aria-label="Buscar categorías"
          />
        </div>
        <button type="button" className="btn btn--primary" onClick={onCreate}>
          <PlusIcon size={15} />
          Nueva categoría
        </button>
      </div>

      {loading ? (
        <div className="empty-state">Cargando colecciones...</div>
      ) : categories.length === 0 ? (
        <div className="empty-state">
          <TagIcon size={24} />
          <h3>Sin colecciones coincidentes</h3>
          <p>Crea una nueva categoría para clasificar las obras del acervo.</p>
          <button type="button" className="btn btn--primary" onClick={onCreate}>
            <PlusIcon size={15} />
            Crear categoría
          </button>
        </div>
      ) : (
        <div className="categories-grid">
          {categories.map((category) => (
            <article key={category.id} className="category-card">
              <div className="category-card__header">
                <h3>{category.name}</h3>
                <button
                  type="button"
                  className="count-link"
                  onClick={() => onFilterByCategory(category.id)}
                  title="Ver obras de esta colección"
                >
                  {category.books_count} {category.books_count === 1 ? 'obra' : 'obras'} →
                </button>
              </div>

              <p className="category-card__desc">
                {category.description || 'Sin notas descriptivas registradas.'}
              </p>

              <div className="category-card__actions">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => onEdit(category)}
                >
                  <EditIcon size={13} />
                  Editar
                </button>
                <button
                  type="button"
                  className="btn btn--danger-ghost btn--sm"
                  onClick={() => onDelete(category)}
                >
                  <TrashIcon size={13} />
                  Eliminar
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
